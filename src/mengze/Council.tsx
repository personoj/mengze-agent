import { memo, useEffect, useId, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { ClipboardCopy, History, X } from 'lucide-react'
import { Prose } from '../Type.tsx'
import { time } from '../../shared/format.ts'
import { agents } from '../../shared/meeting.ts'
import { Badge, Mark, people, Portrait } from './Identity.tsx'
import { useDesk } from './desk.ts'
import { inProgress } from './types.ts'
import type { Agent,Thread,Turn,Minute } from './types.ts'
import './council.css'

const streams=['#138370','#366f96','#af7930']
const tasks=[
 {title:'比较两种配套方案',query:'我们想提高食品包装的本地配套率。应该引进新产线，还是先用好园区现有设备？'},
 {title:'选择招商走访城市',query:'武汉和深圳与本地的技术联系有什么不同？电子信息招商先走访哪里？'},
 {title:'核实企业走访资料',query:'帮我核对最近的企业走访资料，找出需要补充的口径。'}
]
const descriptions=['核实资料','权衡项目','研判发展']
/** Three water paths meet above the input, independent of which job the user picks. */
const Pool=memo(function Pool(){
 const id=useId().replaceAll(':','')
 return <div className="mz-court">
   <svg viewBox="0 0 780 236" className="mz-pool" fill="none" preserveAspectRatio="none" aria-hidden>
    <defs>
     <radialGradient id={id+'water'} gradientTransform="matrix(1 0 0 .92 0 .04)">
       <stop stopColor="#ecf4ed"/><stop offset=".67" stopColor="#d7ebe4" stopOpacity=".58"/><stop offset="1" stopColor="#ededda" stopOpacity="0"/>
     </radialGradient>
     <linearGradient id={id+'edge'} x2="1" y2=".03" gradientUnits="objectBoundingBox">
       <stop stopColor="#97b298" stopOpacity="0"/><stop offset=".22" stopColor="#649f90"/><stop offset=".58" stopColor="#8faea1"/><stop offset=".88" stopColor="#d2a867"/><stop offset="1" stopColor="#d2a867" stopOpacity="0"/>
     </linearGradient>
    </defs>
    <ellipse cx="390" cy="139" rx="389" ry="92" fill={'url(#'+id+'water)'}/>
    {[0,1,2,3,4,5].map(i=><ellipse key={i} cx="390" cy="136" rx={378-i*10} ry={77-i*3} fill="none" stroke={'url(#'+id+'edge)'} strokeWidth={i===1?1.4:.8} strokeOpacity={i===1?.54:.17}/>)}
    <ellipse cx="390" cy="136" rx="377" ry="77" stroke="#91a897" strokeOpacity=".5" strokeWidth="2" strokeDasharray="1 15"/>
    {streams.map((c,i)=>{
      const d=['M129 125C143 182 253 176 320 194Q358 205 390 209','M390 102C421 134 356 167 390 209','M651 125C631 179 527 177 460 194Q420 205 390 209'][i]
      return <g key={c}>
        <path d={d} stroke={c} opacity=".48" strokeWidth="1.25"/>
        <path d={d} stroke={c} opacity=".18" strokeWidth=".8" transform="translate(0,4)"/>
        <path d={d} pathLength="100" stroke={c} strokeWidth="3.5" strokeLinecap="round" strokeDasharray="1 100" className="mz-current" style={{animationDelay:(-i*.92)+'s'}}/>
      </g>
    })}
    {[0,1,2].map(i=><ellipse key={i} cx="390" cy="209" rx={20+i*12} ry={6+i*3} stroke="#398872" opacity={.38-i*.11}/>)}
    <circle cx="390" cy="204" r="5" fill="#b58c46" stroke="#f5deae" strokeWidth="2.1"/>
   </svg>
   {agents.map((who,i)=><section key={who} className={'mz-place-at '+people[who].tone}>
     <Portrait who={who}/>
     <div><b><Prose>{who}</Prose></b><span><Prose>{descriptions[i]}</Prose></span></div>
   </section>)}
 </div>
})

export function CouncilStart(){
 const [desk]=useDesk()
 return <div className="mz-council-start">
   <Pool/>
   <h2><Prose>这次，一起商量什么？</Prose></h2>
   <div className="mz-prompts">{tasks.map(t=><button key={t.title} type="button" onClick={()=>desk.set({seedText:t.query})}><Prose>{t.title}</Prose></button>)}</div>
 </div>
}

type Entry=Turn&{from:Agent,minute:Minute}
function isRecord(t:Turn):t is Entry{
 return !!t.minute&&t.from!=='我'&&t.from!=='系统'&&t.stage==='complete'
}

function meeting(t:Thread){
 const entries=t.turns.filter(isRecord)
 const recent=entries.at(-1)
 const active=t.turns.findLast(inProgress)
 const lead=active?.minute?.owner??t.memo.owner??recent?.minute.owner??t.members[0]
 const subject=t.memo.topic??recent?.minute.topic
 const newest=t.turns.at(-1)
 const scope=t.memo.sid??recent?.minute.sid
 const part=entries.filter(e=>e.minute.sid===scope)
 const working=active?.stage==='picking'?undefined:active
 const trial=working?.minute?.trial??(newest?.minute?.trial||newest?.mode==='simulation')
 const official=part.findLast(m=>m.minute.verdict&&!m.minute.trial)
 const provisional=part.findLast(m=>m.minute.verdict&&m.minute.trial)
 const cited=(trial?provisional:official)??official
 const members=lead&&t.members.includes(lead)?[lead,...t.members.filter(w=>w!==lead)]:t.members
 const done=recent?.minute
 const interrupted=newest?.stage==='interrupted'
 const live=working?.minute
 const summary=interrupted?'已停止本次办理，已完成的查证和测算仍可回看。':
   live?.verdict||live?.live||cited?.minute.verdict||done?.output||''
 const label=interrupted?'已停止':active&&!live?.verdict?'正在会商':live?.label||cited?.minute.label||'会商记录'
 const joint=members.length>1||!!t.memo.localGoal||entries.some(e=>e.handoff)
 const title=subject||t.title.replace(/[。？]$/,'')
 return {entries,recent,lead,title,members,summary,label,joint,active,trial,official,working}
}

function Emphasis({text}:{text:string}){
 return <Prose>{text.split(/(\d+(?:[,，]\d{3})*(?:\.\d+)?(?:\s*(?:吨|件|天|%|批|家))?|暂缓新线|可以初谈|跟进本地交付|跟踪本地复购)/g).map((p,i)=>i%2?<b key={i}>{p}</b>:p)}</Prose>
}

function locate(turn:Turn){
 const el=document.getElementById('turn-'+turn.id)
 if(!el)return
 el.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
 el.animate([{backgroundColor:'#e8f3eb',offset:.08},{backgroundColor:'transparent'}],{duration:1500})
}

export function CouncilHead({thread,children}:{thread:Thread,children:ReactNode}){
 const [desk]=useDesk()
 const [open,setOpen]=useState(false)
 const pop=useRef<HTMLElement>(null)
 const trigger=useRef<HTMLButtonElement>(null)
 const {entries,lead,members,title,summary,label,joint,active,trial,official,working}=meeting(thread)
 const original=thread.turns.find(m=>m.from==='我')
 const show=joint&&!!summary
 const inviteOnly=thread.turns.at(-1)?.from==='系统'&&thread.turns.at(-1)?.text.includes('邀请')
 const order=[...entries].reverse()
 const lastJobs=members.map(who=>{
   const latest=thread.turns.findLast(e=>e.from===who&&e.stage!=='picking'&&e.stage!=='interrupted')
   const busy=working?.from===who
   const status=!latest?'已邀':lead===who?'主办':busy?latest.minute?.part||'办理中':latest.minute?.part||people[who].short
   return {who,latest,busy,status}
 })
 const copy=()=>{
   const note=[title,original?.text,'',label+'　'+summary,'',...entries.map(m=>m.from+' · '+m.minute.part+'　'+m.minute.output)].join('\n')
   void navigator.clipboard.writeText(note).then(()=>desk.toast('已复制会商要点与交接依据')).catch(()=>desk.toast('请选中记录复制'))
 }
 const toggle=()=>{if(!open)desk.pause();setOpen(v=>!v)}
 const jump=(turn:Turn)=>{desk.pause();setOpen(false);locate(turn)}
 useEffect(()=>{
   if(!open)return
   const outside=(e:PointerEvent)=>{if(!pop.current?.contains(e.target as Node))setOpen(false)}
   const key=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();setOpen(false);trigger.current?.focus({preventScroll:true})}}
   window.addEventListener('pointerdown',outside)
   window.addEventListener('keydown',key)
   return ()=>{window.removeEventListener('pointerdown',outside);window.removeEventListener('keydown',key)}
 },[open])
 return <section className={'mz-joint-head'+(show?' recorded':'')+(active?' active':'')} ref={pop} aria-label="本次会商">
   <header className="mz-chat-head">
     <button type="button" className="mz-agenda-title" onClick={toggle} ref={trigger} aria-expanded={open} aria-label="查看会商记录" title={title}>
       <Mark size={32}/><strong><Prose>联合会商</Prose></strong><i/><span className="mz-agenda-full"><Prose>{title}</Prose></span><span className="mz-agenda-short"><Prose>{title.replace('本地配套与新线招引','配套与招引').replace('园区承载条件','园区承载')}</Prose></span>
     </button>
     <div className="mz-seats" aria-label="参与本次议题">
       {lastJobs.map(({who,latest,busy,status})=>
         <button key={who} type="button" className={'mz-seat '+people[who].tone+(busy?' busy':'')+(lead===who?' chair':'')}
           onClick={()=>latest?jump(latest):desk.set({seedText:'@'+who+' '})}
           title={latest?.minute?.output||(!latest?'请'+who+'补充意见':'回看'+who+'的工作')}
           aria-label={who+' · '+(lead===who?'主办 · ':'')+(latest?'回看'+(latest.minute?.part||'发言'):'已邀请')}>
           <Badge who={who} size={29} active={busy}/><b><Prose>{who}</Prose></b><em><Prose>{status}</Prose></em>
         </button>)}
     </div>
     {children}
   </header>
   {show&&<button type="button" className={'mz-verdict'+(trial?' trial':'')} onClick={toggle} aria-expanded={open} aria-label="回看共同判断和交接依据">
     <span className="mz-verdict-label"><i/><Prose>{inviteOnly?'已带入':label}</Prose></span>
     <span className="mz-verdict-line" key={summary}><Emphasis text={summary}/></span>
     <span className="mz-verdict-history"><History size={17}/><Prose>回看</Prose></span>
   </button>}
   {open&&<section className="mz-notebook" aria-label="会商记录" role="dialog">
     <header><Mark size={32}/><h3><Prose>会商记录</Prose></h3><button className="mz-quiet" onClick={copy}><ClipboardCopy size={17}/><Prose>复制要点</Prose></button>
       <button type="button" className="mz-ibtn" aria-label="关闭会商记录" onClick={toggle}><X size={18}/></button></header>
     <div className="mz-minutes" tabIndex={0}>
       {original&&<button className="mz-opening" onClick={()=>jump(original)}><span><Prose>议题</Prose></span><strong><Prose>{thread.memo.mandate||original.text}</Prose></strong></button>}
       {summary&&<div className="mz-joint-conclusion"><b><Prose>{label}</Prose></b><span><Emphasis text={summary}/></span></div>}
       {trial&&official?.minute.verdict&&<div className="mz-actual"><Prose>原判断　{official.minute.verdict}</Prose></div>}
       <div className="mz-takeaways"><b><Prose>依据与改判</Prose></b><small><Prose>选择一条回到原文</Prose></small></div>
       <div className="mz-ledger">
        {order.map(m=><button key={m.id} className={'mz-activity '+people[m.from].tone} onClick={()=>jump(m)}>
          <Badge who={m.from} size={30}/><span className="mz-ledger-label"><b><Prose>{m.from}</Prose></b><em><Prose>{m.minute.part}</Prose></em></span>
          <span className="mz-ledger-evidence"><Prose>{m.minute.output}</Prose></span><small>{time(new Date(m.time).toISOString())}</small>
        </button>)}
        {!order.length&&<p><Prose>{active?'正在处理这项委托。':'请从完整会话中回看原始依据。'}</Prose></p>}
       </div>
     </div>
   </section>}
 </section>
}
