import {labels,scopeOf} from './catalog.ts'
import {Preview} from './Preview.tsx'
import { Layers as Layers3 } from 'lucide-react'
import { Prose } from '../Type.tsx'
import { Readable } from './Readable.tsx'
import { memo, useEffect,useLayoutEffect,useRef,useState } from 'react'
import { ArrowDown, ArrowUpRight, BookOpenText, Boxes, ChartNoAxesCombined, Check, ChevronDown, CircleStop, ClipboardCheck, Copy, Database, FileText, Globe2, History, ListOrdered, LoaderCircle, MapPinned, MessageSquarePlus, MonitorPlay, MoreHorizontal, NotebookTabs, PanelRightOpen, Pause, Phone, Plus, Scale, Search, Sparkles, SquarePen, UsersRound, UserRoundPlus, Waves, X } from 'lucide-react'
import { agents } from '../../shared/meeting.ts'
import { time, num } from '../../shared/format.ts'
import { current,inProgress,running } from './types.ts'
import type { Agent, Seat, Tool, ToolCall, Turn } from './types.ts'
import { useDesk,useActions } from './desk.ts'
import { Badge,people } from './Identity.tsx'
import { Composer } from './Composer.tsx'
import { Empty } from './Workspace.tsx'
import { CouncilHead,CouncilStart } from './Council.tsx'
import { estimate } from './evidence.ts'
import { seriesFor } from './research.ts'
import { related } from './regions.ts'
import { observation } from '../../shared/flows.ts'
import { Panel,prepareTool } from './Panel.tsx'

export const toolsIcon={
 '地方档案':BookOpenText,'流空间':Globe2,'订单测算':ChartNoAxesCombined,'产业园区':Boxes,
 '承载条件':MapPinned,'规划依据':NotebookTabs,'共生研判':Waves,'产业排序':ListOrdered,'共享排产':Layers3
}

function ChatHead(){
 const [desk,s]=useDesk()
 const t=current(s)
 const [invite,show]=useState(false)
 const root=useRef<HTMLDivElement>(null)
 const all=s.seat==='联合会商'
 useEffect(()=>{
  const close=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))show(false)}
  document.addEventListener('pointerdown',close)
  return ()=>document.removeEventListener('pointerdown',close)
 },[])
 const actions=<div className="mz-chat-actions">
    <div className="mz-invite" ref={root}>
     <button type="button" className="mz-quiet" aria-label="邀请智能体参与会商" onClick={()=>show(v=>!v)}><UserRoundPlus size={18}/><span><Prose>{all?'邀请':'邀请会商'}</Prose></span></button>
     {invite&&<div className="mz-menu"><div className="mz-menu-caption"><Prose>邀请参与本次会商</Prose></div>{agents.filter(w=>s.seat!==w).map(w=>
       <button key={w} onClick={()=>{desk.invite(w);show(false)}}><Badge who={w} size={28}/><b><Prose>{w}</Prose></b><small><Prose>{people[w].short}</Prose></small>{t?.members.includes(w)?<Check size={16}/>:<Plus size={16}/>}</button>)}</div>}
    </div>
    <button className={'mz-follow '+s.follow} aria-label={s.follow==='paused'?'恢复跟随':'跟随智能体'} aria-pressed={s.follow==='live'} onClick={()=>desk.follow()}>
      {s.follow==='paused'?<Pause size={15}/>:<MonitorPlay size={17}/>}<span><Prose>{s.follow==='paused'?'恢复跟随':'跟随智能体'}</Prose></span><i/>
    </button>
    <button className="mz-ibtn" aria-label="新对话" title="新对话" onClick={()=>desk.newChat(s.seat)}><SquarePen size={19}/></button>
   </div>
 if(all&&t)return <CouncilHead key={t.id} thread={t}>{actions}</CouncilHead>
 return <header className="mz-chat-head">
   <div className="mz-title-row"><Badge who={s.seat} size={34}/><strong><Prose>{s.seat}</Prose></strong>
    {!all&&<small><Prose>{people[s.seat as Agent].job}</Prose></small>}
   </div>
   {actions}
 </header>
}

export function Text({value}:{value:string}){
 const parts=value.replace(/^\s*#{1,5}\s+/gm,'').split(/(\*\*[^*\n]+\*\*|(?<![\d.])\d+(?:[,，]\d{3})*(?:\.\d+)?\s*(?:kVA|千伏安|吨|件|天|万元|小时|%|％|㎡|平方米|批|家))/g)
 return <>{parts.map((part,i)=>part.startsWith('**')?<strong key={i}>{part.slice(2,-2)}</strong>:i%2?<b key={i}>{part}</b>:part)}</>
}
const Body=memo(function Body({value,streaming=false,finding=false}:{value:string,streaming?:boolean,finding?:boolean}){
  return streaming?<Text value={value}/>:<Readable className={finding?'mz-finding':''}><Text value={value}/></Readable>
})
const Card=memo(function Card({call,open}:{call:ToolCall,open:boolean}){
 const desk=useActions()
 const Icon=toolsIcon[call.type]
 const book=desk.state().boot.book
 const geo=call.type==='流空间'&&call.frame.geo
 const short=geo?scopeOf(call.frame):labels[call.type]
 const title=call.type==='订单测算'?call.title.split(' · ').at(-1):undefined
 const detail=geo&&geo.targets.length>1?call.summary+(geo.kind==='capital'?' 万元':''):call.summary
 const readings=geo&&geo.targets.length===2?geo.targets.map(n=>{
   const rows=related(geo,n)
   return {name:n, value:rows.length===1?rows[0].value:undefined, label:rows.length===1?observation(rows[0]):rows.length?rows.length+' 条':'未收录'}
 }):undefined
 const max=Math.max(0,...(readings??[]).map(x=>x.value??0))
 const pictorial=!readings&&['流空间','订单测算','产业园区'].includes(call.type)
 return <button className={'mz-tool-card'+(open?' chosen':'')} id={'call-'+call.id} data-card={call.id} data-tool={call.type} data-pair={!!readings} title={open?'收回'+labels[call.type]:'打开'+labels[call.type]} onPointerEnter={()=>prepareTool(call)} onFocus={()=>prepareTool(call)} aria-expanded={open} onClick={()=>open?desk.close():desk.open(call)}>
  <span className="mz-card-chip"><Icon size={22}/></span>
  <span className="mz-tool-copy"><strong>{labels[call.type]}{geo?<em>{short}</em>:title?<em>{title}</em>:null}</strong>
      {readings&&geo&&!call.error?<span className="mk-rivals">
       {readings.map(r=><span key={r.name}><b>{r.name}</b><span className="mk-measure">{r.label}{r.value!=null&&geo.kind==='capital'?' 万元':''}</span>
        <span className="mk-weight" aria-hidden="true"><i style={{width:max&&r.value!=null?r.value/max*100+'%':'0%'}}/></span></span>)}
      </span>:<small className={call.error?'mk-error':''}>{call.error||detail}</small>}</span>
  {pictorial&&!call.error&&<span className="mz-spark"><Preview b={book} call={call}/></span>}
  <span className="mk-open">{open?'收起':'查看'}</span>
 </button>
})
function Decision({turn}:{turn:Turn}){
 const desk=useActions()
 const d=turn.decision!
 if(d.resolved)return <div className="mz-old-choice"><Check size={15}/><div><Prose>{d.title}</Prose></div><span><Prose>{d.resolved}</Prose></span></div>
 const label={call:'授权模拟回访',assign:'加入交办记录',save:'确认归档',review:'确认内容',source:'补充材料'}[d.kind]
 const Icon=d.kind==='call'?Phone:ClipboardCheck
 return <section className="mz-choice">
   <div className="mz-choice-title"><Icon size={21}/><h3><Prose>{d.title}</Prose></h3></div>
   <p><Prose>{d.hint}</Prose></p>
   <div><button className="mz-primary" onClick={()=>desk.decide(turn.id,d,d.kind)}><Prose>{label}</Prose></button>
   {d.kind==='call'&&<button onClick={()=>desk.decide(turn.id,d,'source')}><Prose>我有纪要</Prose></button>}
   <button onClick={()=>desk.decide(turn.id,d,'ignore')}><Prose>{d.kind==='call'?'暂不联系':d.kind==='save'?'仅本次使用':'暂缓'}</Prose></button></div>
 </section>
}
const Message=memo(function Message({turn,open}:{turn:Turn,open?:string}){
 const desk=useActions()
 const m=turn
 if(m.from==='系统')return <div className="mz-system"><Prose>{m.text}</Prose></div>
 if(m.from==='我')return <div id={'turn-'+m.id} className="mz-sent">
  {m.docs?.map((d,i)=><details key={i} className="mz-quoted"><summary><FileText size={17}/>{d.name}</summary><p>{d.text}</p></details>)}
  <div><Readable>{m.text}</Readable></div></div>
 const busy=inProgress(m)
 if(m.stage==='picking')return <div className="mz-routing"><i className="mz-pulse"/><Prose>正在判断由谁承接</Prose></div>
 const stamp=m.mode==='rules'?'本地规则':m.mode==='fallback'?'模型未接通 · 本地规则':m.mode==='simulation'?'模拟回访':m.mode==='deepseek'?m.finding?'本地核算 · DeepSeek':'DeepSeek':undefined
 return <article id={'turn-'+m.id} className={'mz-reply '+people[m.from].tone}>
  {m.handoff&&<button className="mz-transfer" onClick={()=>{
    desk.pause()
    document.getElementById('turn-'+m.handoff!.id)?.scrollIntoView({block:'start',behavior:'smooth'})
  }} title="回看交接依据">
    <Badge who={m.handoff.source} size={23}/><b><Prose>{m.handoff.source}</Prose></b><span className="mz-stream-path"><i/></span><b><Prose>{m.from}</Prose></b><em><Prose>{m.handoff.detail}</Prose></em>
  </button>}
  <div className="mz-speaker"><Badge who={m.from} size={37} active={busy}/><b><Prose>{m.from}</Prose></b><span><Prose>{people[m.from].short}</Prose></span>
    {m.relation&&!m.handoff&&<em><Prose>{m.relation}</Prose></em>}
  </div>
  <div className="mz-reply-body">
   {m.activity&&<div className="mk-intent"><Prose>{m.activity}</Prose></div>}
   {m.tools?.length?<div className="mz-tools">{m.tools.map(c=><Card key={c.id} call={c} open={open===c.id}/>)}</div>:null}
   {busy&&m.pending&&<div className="mk-pending" role="status"><i className="mz-pulse"/>正在调用{labels[m.pending]}</div>}
   {(m.text||m.finding)&&<div className={'mz-prose'+(busy?' generating':'')}>{m.finding&&<Body value={m.finding} finding/>}{m.text&&<Body value={m.text} streaming={busy}/>}</div>}
   {!m.text&&busy&&!m.pending&&<div className="mz-reasoning"><i className="mz-pulse"/><Prose>{m.stage==='writing'?(m.finding?'正在核对下一步':'正在整理依据'):'正在核对资料'}</Prose></div>}
   {m.phone&&<details className="mz-transcript"><summary><Phone size={16}/>模拟回访记录 · {m.phone.duration} 秒</summary>
    {m.phone.lines.map(line=><p key={line.id}><strong>{line.speaker==='company'?'企业方':'我方'}</strong>{line.text}{line.cut?'（中断）':''}</p>)}</details>}
   {m.stage==='interrupted'&&<div className="mz-stopped"><CircleStop size={15}/>已停止 <button onClick={()=>{const t=current(desk.state());const index=t?.turns.findIndex(v=>v.id===m.id);const last=t?.turns.slice(0,index).findLast(v=>v.from==='我');if(last)void desk.send({text:last.text,docs:last.docs})}}>重新办理</button></div>}
   {m.decision&&<Decision turn={m}/>}
   {!busy&&stamp&&<footer className="mz-meta"><details className="mk-meta"><summary>{stamp}</summary><span>{time(new Date(m.time).toISOString())}　{m.selected==='model'?'模型参与分工':'本地规则匹配'}{m.mode==='deepseek'?' · 流式答复':''}</span></details>
      {m.text&&<button aria-label="复制答复" title="复制答复" onClick={()=>navigator.clipboard.writeText([m.finding,m.text].filter(Boolean).join('\n')).then(()=>desk.toast('已复制答复')).catch(()=>desk.toast('请选中文字复制'))}><Copy size={15}/></button>}</footer>}
  </div>
 </article>
})

export function Chat(){
 const [desk,s]=useDesk()
 const t=current(s)
 const lane=useRef<HTMLDivElement>(null)
 const pin=useRef(true)
 const [unseen,setUnseen]=useState(false)
 const last=t?.turns.at(-1)
 const lastUser=t?.turns.findLast(v=>v.from==='我')?.id
 const jump=()=>{if(lane.current)lane.current.scrollTop=lane.current.scrollHeight;pin.current=true;setUnseen(false)}
 useLayoutEffect(()=>{pin.current=true;jump()},[t?.id,lastUser])
 useLayoutEffect(()=>{
   const el=lane.current
   if(!el)return
   const size=new ResizeObserver(()=>{if(pin.current)el.scrollTop=el.scrollHeight})
   if(el.firstElementChild)size.observe(el.firstElementChild)
   return()=>size.disconnect()
 },[t?.id])
 useLayoutEffect(()=>{
   if(!lane.current)return
   if(pin.current)lane.current.scrollTop=lane.current.scrollHeight
   else setUnseen(true)
 },[last])
 const scroll=()=>{
   const el=lane.current!
   pin.current=el.scrollHeight-el.clientHeight-el.scrollTop<50
   setUnseen(!pin.current)
 }
 return <div className={'mz-conversation'+(s.tool?' open':'')+(s.wide?' wide':'')}>
   <div className={'mz-thread'+(s.seat==='联合会商'?' joint':'')}>
     <ChatHead/>
     {!t?<div className="mz-starter">{s.seat==='联合会商'?<CouncilStart/>:<Empty seat={s.seat}/>}<div className="mz-feed-width"><Composer/></div></div>:<>
      <div className="mz-scroll" tabIndex={0} role="log" aria-live="off" aria-label="完整对话" ref={lane} onScroll={scroll} onKeyDown={e=>{if(['PageUp','Home','ArrowUp'].includes(e.key)){pin.current=false;desk.pause()}}}
        onWheel={e=>{if(e.deltaY<0){pin.current=false;desk.pause()}}} onPointerDown={e=>{if((e.target as HTMLElement).closest('button'))return;desk.pause()}}>
        <div className="mz-feed-width mz-feed">{t.turns.map(m=><Message key={m.id} turn={m} open={m.tools?.some(r=>r.id===s.tool?.id)?s.tool?.id:undefined}/>)}</div>
      </div>
      <div className="mz-dock">
       <div className="mz-feed-width">
       {unseen&&<button className="mz-jump" onClick={jump} aria-label="回到最新消息"><ArrowDown size={19}/></button>}
       <Composer/>
       </div>
      </div>
     </>}
   </div>
   <Panel/>
 </div>
}
