import {useMemo,useState} from 'react'
import { ChevronLeft, ChevronRight, History, Plus, UserRound } from 'lucide-react'
import {assess} from '../../shared/analysis.ts'
import {chronicle,preferredCase} from '../../shared/memory.ts'
import {daysDiff,mmdd,num,pct,relative,plus,time,today} from '../../shared/format.ts'
import type {Action,Book} from '../../shared/types.ts'
import {Button,CallButton,Badge,IconButton,Empty,Mark,PageTitle} from '../ui.tsx'
import {useDesk} from '../store.tsx'
import {Type} from '../Type.tsx'
import {taskDraft} from '../plans.ts'
import {Thing} from './Things.tsx'
import './agenda.css'

const names:Record<Action['status'],string>={open:'待跟进',paused:'已暂停',done:'已完成',withdrawn:'已撤回'}
const weekday=(date:string)=>'日一二三四五六'[new Date(date).getUTCDay()]
const latestChange=(b:Book,t:Action)=>b.diary.findLast(d=>d.action===t.id&&(!d.inquiry||!t.inquiry||d.inquiry===t.inquiry))

function PageOfDay({day,status}:{day:string,status:Action['status']}){
  const delta=daysDiff(day)
  const anno=status==='open'?delta===0?'今天':delta===1?'明天':delta<0?'已逾期':'周'+weekday(day):status==='done'?'完成':'原定'
  return <time className={'agenda-stamp '+(status!=='open'?status:delta<=0?'soon':'later')} dateTime={day} title={day}>
    <span>{Number(day.slice(5,7))} 月</span>
    <b>{day.slice(-2)}</b>
    <small>{anno}</small>
  </time>
}

function AgendaLine({t}:{t:Action}){
  const {b,show}=useDesk()
  const s=b.sectors.find(s=>s.id===t.sid)!
  const o=b.orgs.find(org=>org.id===t.org)
  const item=latestChange(b,t)
  const date=t.status==='done'&&t.outcome?today(t.outcome.at):t.due
  const open=t.status==='open'
  const details=t.status==='done'?t.outcome?.summary:!open?item?.detail:undefined
  const person=o?.person?.split(' · ')[0]
  return <button className={'paper agenda-row '+t.status} onClick={()=>show({type:'task',id:t.id})}>
    <PageOfDay status={t.status} day={date}/>
    <div className="agenda-copy">
      <div className="agenda-by">
        <span>{s.name}</span>{o&&<><i/>{o.name}{person?' · '+person:''}</>}
        <span className="agenda-person"><UserRound size={13}/>{t.owner}</span>
      </div>
      <h3><Type>{t.title}</Type>
        {!open?<Badge tone={t.status==='done'?'':'muted'}>{names[t.status]}</Badge>:daysDiff(t.due)<0?<Badge tone="gold">逾期 {-daysDiff(t.due)} 天</Badge>:null}
      </h3>
      <p>{details||t.note}</p>
    </div>

  </button>
}

function Week({tasks,select,chosen}:{tasks:Action[],select:(day?:string)=>void,chosen?:string}){
  const [offset,jump]=useState(0)
  const start=plus(today(),offset)
  const days=Array.from({length:7},(_,i)=>plus(start,i))
  const forward=(delta:number)=>{select(undefined);jump(x=>x+delta)}
  return <section className="paper agenda-week">
    <div className="row">
      <b>{Number(start.slice(5,7))}{start.slice(5,7)===days[6].slice(5,7)?'':'–'+Number(days[6].slice(5,7))} 月日程</b>
      {(offset!==0||chosen)&&<button className="week-today" onClick={()=>{select(undefined);jump(0)}}>回到本周</button>}
      <div className="push row">
        <IconButton label="前七天" onClick={()=>forward(-7)}><ChevronLeft size={15}/></IconButton>
        <IconButton label="后七天" onClick={()=>forward(7)}><ChevronRight size={15}/></IconButton>
      </div>
    </div>
    <div className="week-days">{days.map(day=>{
      const items=tasks.filter(t=>t.due===day&&t.status==='open')
      return <button key={day} className={chosen===day?'chosen':day===today()?'now':''} onClick={()=>select(chosen===day?undefined:day)}
          aria-pressed={chosen===day} aria-label={mmdd(day)+' · '+items.length+' 项待跟进'}>
        <span>{day===today()?'今':weekday(day)}</span><b>{Number(day.slice(-2))}</b>
        <span>{items.slice(0,3).map(t=><i key={t.id}/>)}</span>
      </button>
    })}</div>
  </section>
}

function AgendaNote({sid}:{sid:string}){
  const {b,go,show}=useDesk()
  const q=preferredCase(b,sid)
  const thread=useMemo(()=>chronicle(b,sid,q),[b,sid,q])
  const {a,story}=thread
  const latest=story.at(-1)
  if(!latest)return null
  const change=story.findLast(x=>x.kind==='change'&&x.version?.verdict!==x.previous?.verdict)
  const important=change&&latest.kind==='pattern'&&Math.abs(Date.parse(change.at)-Date.parse(latest.at))<60000?change:latest
  const former=important.previous,current=important.version
  const prior=a.actions.findLast(t=>t.inquiry===q?.id&&t.kind==='meet')
  const isSwitch=important.kind==='change'&&current===q?.versions.at(-1)&&q&&former
  const unasked=a.rows.find(r=>r.estimated)
  const title=isSwitch&&prior&&['withdrawn','paused'].includes(prior.status)?
    (a.lead?.name||'项目方')+'的约谈'+names[prior.status]:unasked&&prior?.status==='open'?'见面前，先核对这笔订单':important.heading
  const body=isSwitch&&current?`订单覆盖率从 ${pct(former.load)} 变为 ${pct(current.load)}。${current.title}。`:
    unasked&&prior?.status==='open'?unasked.org.name+'的 '+num(unasked.gross.n)+' '+a.s.unit+' 外协里，扣掉指定采购后还有多少能转回本地？':important.text
  const figure=unasked&&prior?.status==='open'?story.find(x=>x.kind==='plan')??important:important
  return <section className="agenda-note">
    <div className="row"><Mark size={22}/><span>{isSwitch?'安排有变':unasked?'会前核查':'最近进展'}</span></div>
    <div className="agenda-object"><Thing s={a.s} chapter={figure}/></div>
    <h3><Type>{title}</Type></h3>
    <p>{body}</p>
    {isSwitch?<Button size="sm" kind="border" onClick={()=>show({type:'change',inquiry:q.id,prev:former.id})}>重看改判</Button>:
      unasked&&q&&prior?.status==='open'?<CallButton org={unasked.org.id} inquiry={q.id} kind="border" topic={a.gaps.find(g=>g.org.id===unasked.org.id)?.question}>回访{unasked.org.name}</CallButton>:
      <Button size="sm" kind="border" onClick={()=>show({type:'thread',sid,inquiry:q?.id})}>按过程回看</Button>}
  </section>
}

export function Agenda(){
  const {b,go,show,route}=useDesk()
  const [category,view]=useState<Action['status']|'all'>(['open','paused','withdrawn','done'].includes(route.id??'')?route.id as Action['status']:'open')
  const [sid,chooseSector]=useState('')
  const [date,select]=useState<string>()
  const data=b.actions.filter(t=>!sid||t.sid===sid)
  const selected=(t:Action)=>category==='all'||t.status===category
  const changed=(t:Action)=>t.outcome?.at??latestChange(b,t)?.at??t.createdAt
  const list=data.filter(t=>selected(t)&&(!date||t.due===date)).sort((x,y)=>category==='open'?x.due.localeCompare(y.due):changed(y).localeCompare(changed(x)))
  const focus=sid||b.diary.findLast(d=>/改判|试单复盘|更新策略/.test(d.title)||d.action&&b.actions.find(t=>t.id===d.action)?.followTrial)?.sid||b.sectors[0].id
  function add(){
    const fields=taskDraft(b,assess(b,sid||b.sectors[0].id),'custom')
    show({type:'newTask',fields:{...fields,due:date??fields.due}})
  }
  const group=category==='open'&&!date?[
    {name:'今天及逾期',items:list.filter(t=>daysDiff(t.due)<=0)},
    {name:'接下来七天',items:list.filter(t=>daysDiff(t.due)>0&&daysDiff(t.due)<=7)},
    {name:'稍后',items:list.filter(t=>daysDiff(t.due)>7)},
  ]:[{name:date?mmdd(date)+' · 周'+weekday(date):category==='all'?'近期更新':names[category],items:list}]
  return <div className="wrap page enter agenda-page">
    <PageTitle title="行动簿" sub={b.area+'　/　'+mmdd(today())+'　星期'+weekday(today())}>
      <Button kind="border" onClick={()=>go('journal',sid||undefined)} icon={<History size={16}/>}>交接记录</Button><Button onClick={add} icon={<Plus size={16}/>}>新建行动</Button>
    </PageTitle>
    <div className="agenda-tools">
      <div className="agenda-filter scrollable">
        {(['open','paused','done','withdrawn','all'] as const).map(k=><button key={k} onClick={()=>{select(undefined);view(k)}} aria-pressed={category===k}>
          {k==='all'?'全部':names[k]} <b>{k==='all'?data.length:data.filter(t=>t.status===k).length}</b></button>)}
      </div>
      <select aria-label="按产业筛选" value={sid} onChange={e=>{chooseSector(e.target.value);select(undefined)}}><option value="">全部产业</option>{b.sectors.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select>
    </div>
    <div className="agenda-layout">
      <div className="agenda-table">
        {date&&<button className="date-clear" onClick={()=>select(undefined)}>查看全部日期</button>}
        {group.map(g=>g.items.length?<section key={g.name} className="agenda-group">
          <h2>{g.name}</h2>{g.items.map(t=><AgendaLine key={t.id} t={t}/>)}</section>:null)}
        {!list.length&&<div className="paper"><Empty title={date?mmdd(date)+' 没有待跟进的行动':'没有这类行动'}><Button kind="border" onClick={add}>{date?'安排在这一天':'新建行动'}</Button></Empty></div>}
      </div>
      <aside className="agenda-aside">
        <Week tasks={data} select={v=>{view('open');select(v)}} chosen={date}/>
        <AgendaNote sid={focus}/>
      </aside>
    </div>
  </div>
}
