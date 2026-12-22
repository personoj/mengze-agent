import { Type } from './Type.tsx'
import { Atlas } from './atlas/Atlas.tsx'
import { FolderCard,Exhibit } from './memory/Identity.tsx'
import { clipSource, FactReplay, recording } from './Replay.tsx'
import { Trace, useWaveform } from './model/QuoteMark.tsx'
import { useMemo, useState } from 'react'
import { AudioLines, BookOpen, Building2, CalendarDays, Factory, FilePlus2, History, Landmark, Library, MapPin, PencilLine, Plus, Quote, Search, UserRound, Waypoints } from 'lucide-react'
import type { Fact, Organization, OrgKind } from '../shared/types.ts'
import { assess } from '../shared/analysis.ts'
import { currentFacts, displayValue, expired, fullDate, isText, label, mmdd, plus, time, today, trustWords } from '../shared/format.ts'
import { useDesk } from './store.tsx'
import { Badge, Back, Button, CallButton, Empty, FactRow, FactState, Field, IconButton, OrgLink, PageTitle, Sheet, Sources } from './ui.tsx'
import { GapPrompt } from './Cases.tsx'
import './files.css'

export const kinds:OrgKind[]=['本地企业','招商线索','园区','服务机构','产业部门']
export function OrgIcon({kind}:{kind:OrgKind}){
  const Icon=kind==='本地企业'?Factory:kind==='招商线索'?MapPin:kind==='园区'?Building2:kind==='产业部门'?Landmark:Waypoints
  return <span className={'org-icon o'+kinds.indexOf(kind)}><Icon size={20}/></span>
}

export function Files(){
  const {b,route,go,show}=useDesk()
  const [term,setTerm]=useState('')
  const [sid,setSid]=useState('')
  const [kind,setKind]=useState<OrgKind|''>('')
  const all=useMemo(()=>b.sectors.map(s=>assess(b,s.id)),[b])
  const gaps=all.flatMap(a=>a.gaps).filter(g=>(!sid||sid===g.org.sid)&&(!kind||kind===g.org.kind))
  const active=currentFacts(b.facts)
  const q=term.trim().toLowerCase()
  const facts=active.filter(f=>(!sid||f.sid===sid)&&(!kind||b.orgs.find(o=>o.id===f.org)?.kind===kind))
  const matches=facts.filter(f=>(f.quote+f.scope+f.source+f.actor+label(f.metric,b.sectors.find(s=>s.id===f.sid))+f.value+(b.orgs.find(o=>o.id===f.org)?.name??'')).toLowerCase().includes(q))
  const orgs=b.orgs.filter(o=>(!sid||o.sid===sid)&&(!kind||o.kind===kind)&&(!q||(o.name+o.about+o.person+o.place+o.kind).toLowerCase().includes(q)||matches.some(f=>f.org===o.id)))
  const org=b.orgs.find(o=>o.id===route.id)
  const current=route.part||'org'
  const selected=sid||orgs[0]?.sid||b.sectors[0].id
  if(current==='atlas')return <Atlas key={route.id+(route.focus??'')} a={all.find(v=>v.s.id===route.id)??all[0]}/>
  if(org)return <OrgPage key={org.id} o={org}/>
  const tabs=[['org','主体',orgs.length],['records','证据',matches.length],['gaps','待核对',gaps.filter(g=>orgs.some(o=>o.id===g.org.id)).length],['voices','回访',b.interviews.filter(c=>orgs.some(o=>o.id===c.org)).length]] as const
  return <div className="wrap page files-page enter">
    <PageTitle title="地方档案"><Button kind="border" icon={<Library size={18}/>} onClick={()=>show({type:'literature'})}>规划资料</Button><Button kind="border" onClick={()=>go('files',selected,'atlas')} icon={<Waypoints size={16}/>}>产业联系</Button><Button kind="border" onClick={()=>show({type:'org',sid:selected})} icon={<Plus size={16}/>}>新增主体</Button><Button icon={<FilePlus2 size={17}/>} onClick={()=>show({type:'import',sid:selected})}>整理资料</Button></PageTitle>
    <div className="files-filters">
      <div className="quick-filter"><Search size={18}/><input aria-label="搜索地方档案" placeholder="搜企业、经办人或原话…" value={term} onChange={e=>setTerm(e.target.value)}/></div>
      <select aria-label="产业" value={sid} onChange={e=>setSid(e.target.value)}><option value="">全部产业</option>{b.sectors.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select>
      <select aria-label="类型" value={kind} onChange={e=>setKind(e.target.value as OrgKind|'' )}><option value="">全部类型</option>{kinds.map(k=><option key={k}>{k}</option>)}</select>
    </div>
    <div className="case-tabs file-tabs scrollable">{tabs.map(([id,title,n])=><button key={id} onClick={()=>go('files',undefined,id)} className={current===id?'active':''}>{title} <span>{n}</span></button>)}</div>
    {current==='gaps'&&<div className="gap-list">
      {gaps.filter(g=>orgs.some(o=>o.id===g.org.id)).map((g,i)=><GapPrompt key={i} g={g} q={b.inquiries.find(q=>q.sid===g.org.sid&&q.plan.intent!=='study')} compact/>)}
      {!gaps.some(g=>orgs.some(o=>o.id===g.org.id))&&<Empty title="当前范围没有待核对项"/>}
    </div>}
    {current==='voices'&&<div className="paper file-stack">
      {b.interviews.filter(c=>orgs.some(o=>o.id===c.org)).toReversed().map(c=><button className="log-row" key={c.id} onClick={()=>show({type:'interview',id:c.id})}>
        <AudioLines size={21}/><span className="flex1"><b>{b.orgs.find(o=>o.id===c.org)?.name} · 回访</b><span>{c.lines.find(l=>l.speaker==='company'&&!l.cut)?.text}</span></span><small>{mmdd(c.at)} {time(c.at)}</small></button>)}
      {!b.interviews.some(c=>orgs.some(o=>o.id===c.org))&&<Empty title="暂无已确认的回访"/>}
    </div>}
    {current==='records'&&<div className="paper file-stack">{matches.sort((x,y)=>y.date.localeCompare(x.date)||y.createdAt.localeCompare(x.createdAt)).map(f=><FactRow key={f.id} f={f} showOrg/>)}{!matches.length&&<Empty title="还没有符合条件的记录"/>}</div>}
    {current==='org'&&<>
      <div className="org-grid">{orgs.map(o=>{
        const current=facts.filter(f=>f.org===o.id).sort((x,y)=>y.date.localeCompare(x.date))
        return <FolderCard key={o.id} a={all.find(a=>a.s.id===o.sid)!} o={o} items={current}/>
      })}</div>
      {!orgs.length&&<Empty title="没有匹配的主体"><Button kind="border" onClick={()=>show({type:'org',sid:selected})}>新增档案</Button></Empty>}
    </>}
  </div>
}

function OrgPage({o}:{o:Organization}){
  const {b,show,go}=useDesk()
  const a=assess(b,o.sid)
  const s=a.s
  const facts=b.facts.filter(f=>f.org===o.id)
  const active=currentFacts(facts).sort((x,y)=>y.date.localeCompare(x.date)||y.createdAt.localeCompare(x.createdAt))
  const gaps=a.gaps.filter(g=>g.org.id===o.id)
  const inquiries=b.inquiries.filter(q=>q.sid===s.id&&q.versions.some(v=>v.refs.some(ref=>facts.some(f=>f.id===ref)))||q.plan.org===o.id)
  const q=inquiries[0]??b.inquiries.find(q=>q.sid===s.id&&q.plan.intent!=='study')
  const calls=b.interviews.filter(c=>c.org===o.id)
  const [past,setPast]=useState(false)
  const related=a.actions.filter(t=>t.org===o.id||t.refs.some(r=>facts.some(f=>f.id===r)))
  return <div className="wrap page enter org-detail">
    <Back label="地方档案" action={()=>go('files')}/>
    <div className="org-heading">
      <div className="row wrapline"><OrgIcon kind={o.kind}/><h1><Type>{o.name}</Type></h1><Badge>{s.name}</Badge><Badge tone="muted">{o.kind}</Badge><IconButton label="编辑主体资料" onClick={()=>show({type:'org',id:o.id,sid:s.id})}><PencilLine size={16}/></IconButton></div>
      <div className="row wrapline"><Button kind="border" onClick={()=>show({type:'write',org:o.id})} icon={<Plus size={16}/>}>补一条</Button><Button icon={<FilePlus2 size={17}/>} onClick={()=>show({type:'import',sid:s.id,org:o.id})}>整理资料</Button></div>
    </div>
    <div className="row org-by wrapline">{o.place&&<span><MapPin size={15}/>{o.place}</span>}{o.person&&<span><UserRound size={15}/>{o.person}</span>}
      <button onClick={()=>show({type:'history',org:o.id})}><History size={15}/>经办记录</button>
      {q&&<button onClick={()=>show({type:'thread',sid:o.sid,inquiry:q.id})}><BookOpen size={15}/>事项回看</button>}
    </div>
    <Exhibit a={a} o={o}/>
    <div className="org-layout">
      <div className="vstack">
        <section className="paper file-stack org-facts">
          <div className="row spread"><h3>证据档案</h3><label className="row muted"><input type="checkbox" checked={past} onChange={e=>setPast(e.target.checked)}/>含历史值</label></div>
          {!!calls.length&&!!o.about&&<p>{o.about}</p>}
          {(past?facts.toReversed():active).map(f=><FactRow key={f.id} f={f}/>)}
          {!facts.length&&<Empty title="还没有事实记录"><Button kind="light" onClick={()=>show({type:'write',org:o.id})}>补充记录</Button></Empty>}
        </section>
        {!!calls.length&&<div className="paper file-stack org-facts"><h3>通话原文</h3>{calls.toReversed().map(c=><button key={c.id} className="log-row" onClick={()=>show({type:'interview',id:c.id})}><AudioLines size={18}/><span className="flex1">{mmdd(c.at)} {time(c.at)} · {c.duration} 秒</span><Badge tone="gold">模拟回访</Badge></button>)}</div>}
      </div>
      <aside className="vstack">
        {gaps.map((g,i)=><GapPrompt key={i} g={g} q={q}/>)}
        {!gaps.length&&b.demo&&<div className="paper org-facts file-stack">
          <h3>再问一句</h3><p>对 {o.name} 的最新情况还有疑问？</p><CallButton org={o.id} inquiry={q?.id} kind="light">发起模拟回访</CallButton>
        </div>}
        <div className="paper file-stack org-facts">
          <h3>关联事项</h3>
          {inquiries.slice(0,5).map(x=><button className="log-row" key={x.id} onClick={()=>go('cases',x.id)}><BookOpen size={16}/><span className="flex1">{x.question}</span></button>)}
          {related.toReversed().map(t=><button className="log-row" key={t.id} onClick={()=>show({type:'task',id:t.id})}><CalendarDays size={16}/><span className="flex1">{t.title}</span><b className={'action-status '+t.status}>{{open:'待跟进',paused:'已暂停',done:'已完成',withdrawn:'已撤回'}[t.status]}</b></button>)}
          <Button size="sm" kind="link" onClick={()=>show({type:'ask',sid:s.id,initial:'查一下'+o.name+'的最新情况，现有合作机会有哪些？',auto:true})}>围绕这家主体研判</Button>
        </div>
      </aside>
    </div>
  </div>
}
export function Evidence({id}:{id:string}){
  const {b,show,go}=useDesk()
  const f=b.facts.find(f=>f.id===id)!
  const org=b.orgs.find(o=>o.id===f.org)!
  const s=b.sectors.find(s=>s.id===f.sid)!
  const line=recording(b,f)
  const timing=useWaveform(clipSource(b.id,line?.clip),line?.text??f.quote)
  const [position,clock]=useState(0)
  const list=b.facts.filter(x=>x.org===f.org&&x.metric===f.metric)
  const later=list.filter(x=>x.replaces.includes(f.id))
  const previous=list.filter(x=>f.replaces.includes(x.id))
  const current=currentFacts(list).filter(x=>x.id!==f.id)
  const refs=b.inquiries.filter(q=>q.versions.some(v=>v.refs.includes(id))||q.turns.some(t=>t.refs.includes(id)))
  return <Sheet width="side" title="证据详情" sub={s.name+'　/　'+org.name} footer={<>
    <Button kind="border" onClick={()=>go('files',f.org)}>主体档案</Button>
    <Button onClick={()=>show({type:'write',org:f.org,edit:f.id,metric:f.metric})} icon={<PencilLine size={15}/>}>{later.length?'按此补充':'核实或更正'}</Button>
  </>}>
    <div className="evidence-body vstack">
      <div className="fact-head"><div className="row"><b>{label(f.metric,s)}</b><FactState f={f}/></div><div className={isText(f.metric)?'val text':'val'}>{displayValue(f,s)}</div></div>
        {f.correction&&<div className="revision-slab"><b>{f.actor}校订</b><span>初记 {displayValue({...f,value:f.correction.prior},s)}　→　采用 {displayValue(f,s)}</span>{f.correction.note&&<p>{f.correction.note}</p>}</div>}
        <blockquote className={'source-quote'+(timing?' heard':'')}>
          <div className="evidence-key"><Quote size={17}/>{f.interview?'回访原话':'记录原文'}{timing&&<span>{Math.round(timing.duration*position*10)/10} / {Math.round(timing.duration*10)/10} 秒</span>}</div><p><Type>{f.quote}</Type></p>
          {timing&&<Trace timing={timing} p={position}/>}
          <div className="row wrapline"><FactReplay f={f} onFrame={clock} onRelease={()=>clock(0)}/>{f.interview&&<button onClick={()=>show({type:'interview',id:f.interview!})}><AudioLines size={16}/>查看回访原文</button>}
          {f.url&&<a href={f.url} target="_blank" rel="noopener noreferrer">打开原资料 </a>}
        </div>
      </blockquote>
      <dl className="fact-def">
        <dt>主体</dt><dd><OrgLink id={org.id}/></dd>
        <dt>来源</dt><dd>{f.source}</dd>
        <dt>采集方式</dt><dd>{f.origin}{b.demo?' · 演练资料':''}</dd>
          <dt>核实程度</dt><dd>{f.correction?'经办人校订，尚未取得独立佐证':f.trust==='reported'?'来自一方陈述，尚未取得独立佐证':f.trust==='inferred'?'推测，仅作为调查线索':'已由经办人核实'}</dd>
        <dt>发生日期</dt><dd>{fullDate(f.date)}</dd>
        <dt>有效范围</dt><dd>{f.scope}</dd>
        <dt>有效期</dt><dd>{f.days?fullDate(plus(f.date,f.days))+' 前有效':'长期留存'}{expired(f)&&' · 已过期'}</dd>
        <dt>入库</dt><dd>{f.actor}　{mmdd(f.createdAt)} {time(f.createdAt)}</dd>
      </dl>
      {later.length>0&&<section><h3>后续更新</h3>{later.map(x=><FactRow f={x} key={x.id}/>)}</section>}
      {!later.length&&!!current.length&&!isText(f.metric)&&<section><h3>其他同项记录</h3>{current.map(x=><FactRow f={x} key={x.id}/>)}</section>}
      {!!previous.length&&<section><h3>此前记录</h3>{previous.map(x=><FactRow f={x} key={x.id}/>)}</section>}
      {!!refs.length&&<section><h3>在哪些研判中用过</h3>{refs.map(q=><button key={q.id} className="log-row" onClick={()=>go('cases',q.id)}><BookOpen size={16}/><span className="flex1">{q.question}</span></button>)}</section>}
    </div>
  </Sheet>
}
