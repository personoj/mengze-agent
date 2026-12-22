import {pivot} from '../../shared/dispatch.ts'
import {invoke} from '../work/dispatch.ts'
import {useId,useState} from 'react'
import { BookOpen, MapPinned, Network } from 'lucide-react'
import {assess,type Assessment} from '../../shared/analysis.ts'
import {num,pct,mmdd,time,unique} from '../../shared/format.ts'
import {focusGoal,goals,filesFor} from '../../shared/planning.ts'
import {proposal,untested,directionSheet} from '../../shared/mandate.ts'
import {allLocal,aligned,availableArea,away,city,reading,series,areaLabel,onFile,sideNotes,routeLine,type Link,type XY} from '../../shared/flows.ts'
import type {Inquiry} from '../../shared/types.ts'
import {useDesk} from '../store.tsx'
import {Type} from '../Type.tsx'
import {AgentName} from './Literature.tsx'
import {Emblem} from './Emblems.tsx'
import {Button,Sheet,Sources,Empty} from '../ui.tsx'
import {merc} from '../flow/projection.ts'
import './briefing.css'

export function MapInlay({focus}:{focus?:Link}){
 const id=useId().replace(/\W/g,'')+'map'
 const r=focus??allLocal[0]
 if(!r)return null
 const others=allLocal.filter(x=>x.kind===r.kind&&x.scope===r.scope&&x.dir===r.dir&&x.id!==r.id&&x.value>0).sort((a,b)=>a.rank-b.rank).slice(0,40)
 const [ox,oy]=merc(r.dir==='in'?r.end:r.start)
 const pt=(xy:XY)=>{const [x,y]=merc(xy);return [302+(x-ox)*30,98-(y-oy)*23]}
 const items=[...others.toReversed(),r]
 return <svg className="map-inlay" viewBox="0 0 392 172" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
   <defs>
     <radialGradient id={id}><stop stopColor="#fff3c4"/><stop offset=".28" stopColor="#b9e7ce" stopOpacity=".76"/><stop offset="1" stopColor="#b9ffe4" stopOpacity="0"/></radialGradient>
     <linearGradient id={id+'fade'} x1=".04" y1=".4" x2="1" y2=".6">
       <stop stopColor="#09282b"/><stop offset=".4" stopColor="#0b3136" stopOpacity=".91"/><stop offset=".73" stopColor="#071f29" stopOpacity=".22"/><stop offset="1" stopColor="#1e4545" stopOpacity=".19"/>
     </linearGradient>
   </defs>
   <rect width="392" height="172" fill="#092a2d"/>
   <image href="/flow/relief-8.webp" x={302+(201*360/256-180-ox)*30} y={98-(180-97*360/256-oy)*23} width={360/256*16*30} height={360/256*15*23} preserveAspectRatio="none"/>
   {items.map((line,i)=>{
     const [x,y]=pt(line.start),[u,v]=pt(line.end)
     const length=Math.hypot(x-u,y-v)
     const path='M'+x+' '+y+' Q'+((x+u)/2+(y-v)*.14)+' '+((y+v)/2-length*.49)+' '+u+' '+v
     const gold=line===r
     return <g key={line.id}>
       <path d={path} stroke={gold?'#ffe5ac':'#76ddbe'} opacity={gold?.92:.39} fill="none" strokeWidth={gold?2:.65}/>
       <path className="inlay-ray" d={path} pathLength="1" stroke={gold?'#fff5d8':'#c5ffdc'} opacity={gold?1:.85} fill="none" strokeWidth={gold?2.6:1.3} strokeDasharray=".05 .95" style={{animationDelay:-(i*.217)+'s'}}/>
       <circle cx={r.dir==='in'?x:u} cy={r.dir==='in'?y:v} r={1.3} fill="#fce4ad"/>
     </g>
   })}
   <circle cx="302" cy="98" r="17" fill={'url(#'+id+')'}/>
   {[6,10,15].map(k=><ellipse cx="302" cy="98" rx={k} ry={k*.79} key={k} fill="none" stroke="#e4fff4" strokeOpacity={.92-k*.03}/>)}
   <rect width="392" height="172" fill={'url(#'+id+'fade)'}/>
 </svg>
}
export function FlowTicket({q}:{q:Inquiry}){
 const {b,go,show,route}=useDesk()
 const sid=q.sid,a=assess(b,sid)
 const chosen=onFile(b,sid,q)
 const r=chosen?.link
 const match=chosen?.match&&b.orgs.find(x=>x.id===chosen.match)
 const active=directionSheet(b,q)
 const goal=active&&!active.outdated?active.last.goal:focusGoal(b)
 const places=a.orgs.filter(o=>o.kind==='招商线索').map(o=>o.place?.match(/^[\u4e00-\u9fa5]{2}/)?.[0]).filter(Boolean)
 const cities=[...new Set(places)]
 const localities=cities.slice(0,2).join('、')
 const mode=goal==='skills'?'tech':goal==='opening'?'capital':'people'
 const valid=availableArea(b,'xiaogan')
 const open=()=>go('flow',sid,q.id,r?.id??mode)
 if(r){
  const why=sideNotes(b,sid,r)
  const color=series[r.kind]
  return <div className={'contact-decision '+(route.focus==='direction'?'recent':'')}>
     <button className="cutaway" onClick={open}>
       <MapInlay focus={r}/>
       <span><Type>{color.title} · 已纳入研判</Type></span>
       <strong><Type>{r.scope==='network'?routeLine(r):city(away(r))+(match?' · '+match.name:'方向')}</Type></strong>
       <div><Type>{reading(r)}</Type></div>
     </button>
     <div className="contact-proof">
       <button onClick={()=>show({type:'flowInfo',link:r})}>
         <MapPinned size={18}/><Type>{routeLine(r)}{r.scope==='xiaogan'?' · 市级参照':''}</Type>
       </button>
       <p><Type>{match?(match.id===a.lead?.id&&a.pending.length?(why.comparison||'匹配到'+match.place+'的项目。')+'可先联系'+(match.person.split(' · ')[0]||match.name)+'。':a.verdict==='hold'?'保留协作线索，暂缓新线约谈。':why.next):why.next}</Type></p>
     </div>
   </div>
 }
 return <button className="cutaway choose-city" onClick={open}>
   {valid?<MapInlay/>:<div className="inlay-back"/>}
   <span><Type>{goal==='skills'?'联合专利 · 技术协作':goal==='opening'?'外部资源 · 历史投资':cities.length>1?'已找到 '+cities.length+' 座城市的项目线索':'跨地检索'}</Type></span>
   <strong><Type>{goal==='skills'?'去哪找技术伙伴？':goal==='opening'?'哪些城市有投资往来？':cities.length>1?localities+'，先找谁？':'先去哪里找？'}</Type></strong>
   <b><Network size={17}/><Type>流空间分析</Type></b>
 </button>
}

export function TaskOrigin({q}:{q:Inquiry}){
 const {b,show,go}=useDesk()
 const current=directionSheet(b,q),active=current?.last
 return <button className="task-origin" onClick={()=>active?show({type:'issueSlip',inquiry:q.id}):go('insight')}>
   <Emblem office="strategy" size={30}/><Type>{active?(current?.outdated?'此前交办':'产业研判交办'):'本期目标'}</Type>
   <i/><b><Type>{goals[active?.goal??focusGoal(b)].label}</Type></b>
 </button>
}
export function IssueSlip({inquiry}:{inquiry:string}){
 const {b,go,back,show}=useDesk()
 const collection=(b.assignments??[]).filter(a=>a.inquiry===inquiry).toReversed()
 const [pos,set]=useState(0)
 const task=collection[pos]
 const q=b.inquiries.find(t=>t.id===inquiry)
 if(!task||!q)return <Sheet title="任务记录"><Empty title="还没有交办记录"/></Sheet>
 const sources=filesFor(b).filter(f=>task.docs.includes(f.id))
 const version=q.versions.find(v=>v.id===task.version)
 const direction=onFile(b,task.sid,q)
 return <Sheet title="产业研判交办单" width="normal" className="issue-slip" sub={mmdd(task.at)+'　'+time(task.at)+'　·　'+task.actor} footer={<><Button kind="quiet" onClick={()=>go('insight')}>最新优先任务</Button><Button onClick={back}>回到招商决策</Button></>}>
   {collection.length>1&&<select aria-label="查看历次交办" value={pos} onChange={e=>set(+e.target.value)}>{collection.map((t,i)=><option key={t.id} value={i}>{mmdd(t.at)}　{time(t.at)}　{goals[t.goal].label}</option>)}</select>}
   <div className="slip-part"><AgentName office="strategy" detail={goals[task.goal].label}/>
     <h3><Type>{task.title}</Type></h3><p><Type>{task.study}{task.reason}</Type></p>
     <p><Type>{task.guard}</Type></p>
     <div className="lit-sources">{sources.map(d=><button key={d.id} onClick={()=>show({type:'literature',id:d.id})}><BookOpen size={15}/><Type>{d.short}</Type></button>)}</div>
   </div>
   <div className="slip-part"><AgentName office="decision" detail="当时的项目条件"/>
     <p><Type>{version?.line??task.focus}</Type></p>
     <Sources ids={task.refs} max={3}/>
     {direction&&direction.at>=task.at&&direction.at<(collection[pos-1]?.at??'9999')&&<button className="slip-route" onClick={()=>show({type:'flowInfo',link:direction.link})}><MapPinned size={17}/><Type>{routeLine(direction.link)} · {reading(direction.link)}</Type></button>}
   </div>
   <div className="slip-part"><AgentName office="info" detail="当时待核的问题"/><h3><Type>{task.question}</Type></h3><p><Type>{task.check}</Type></p></div>
 </Sheet>
}
export function GateCondition({a}:{a:Assessment}){
 const desk=useDesk()
 const {b,show,route}=desk
 const project=pivot(b,b.inquiries.find(v=>v.id===route.id&&v.sid===a.s.id))
 const {row,required,base}=untested(b,a.s.id)
 if(!row||!required||a.threshold==null)return null
 const refs=unique([...a.rows.filter(x=>x.org.id!==row.org.id).flatMap(x=>x.refs),...a.gate.refs,...a.capacity.refs])
 return <button className="gate-need" onClick={()=>project?.decisive?invoke(desk,project,{kind:'why'}):show({type:'calculation',proof:{
   title:'这次回访的分界',value:num(required,3)+' '+a.s.unit,
   expression:num(a.threshold)+' − '+num(base,3)+' = '+num(required,3)+' '+a.s.unit,
   note:'年产 '+num(a.cap)+' '+a.s.unit+'，覆盖 '+pct(a.rate)+' 需 '+num(a.threshold)+' '+a.s.unit+'。扣除其他企业可计订单，余下由'+row.org.name+'确认能否转回。',refs
 }})}>
   <Type>{row.org.name}至少可转</Type><strong><Type>{num(required,3)} {a.s.unit}</Type></strong><Type>才够约谈</Type>
 </button>
}
