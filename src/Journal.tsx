import { useRef, useState } from 'react'
import { Thread } from './memory/Thread.tsx'
import { BookOpen, Building2, CalendarDays, ClipboardCopy, Download, FileText, Layers3, ListChecks, Printer, Search } from 'lucide-react'
import { answerTag, candidateLines, isScenario, scenarioWords } from '../shared/agent.ts'
import { assess, diagnose } from '../shared/analysis.ts'
import { displayValue, expired, fullDate, label, mmdd, num, pct, relative, time, today, recordKind, unique } from '../shared/format.ts'
import type { Diary, Fact, Id, Inquiry } from '../shared/types.ts'
import { useDesk } from './store.tsx'
import { Badge, Button, Empty, Field, IconButton, Mark, PageTitle, Sheet, Sources } from './ui.tsx'
import briefStyles from './brief.css?raw'
import './brief.css'
import './journal.css'
export function SearchPanel(){
  const {b,go,show}=useDesk()
  const [text,setText]=useState('')
  const term=text.toLowerCase().trim()
  const hit=(...args:unknown[])=>args.join(' ').toLowerCase().includes(term)
  const options=[
    ...b.inquiries.filter(q=>hit(q.question,q.turns.map(t=>t.q+' '+t.answer),q.versions.at(-1)?.title)).toReversed().slice(0,6).map(q=>({key:q.id,type:'研判',title:q.question,sub:q.versions.at(-1)?.title,icon:<BookOpen size={18}/>,select:()=>go('cases',q.id)})),
    ...b.orgs.filter(o=>hit(o.name,o.about,o.person,o.place)).slice(0,9).map(o=>({key:o.id,type:o.kind,title:o.name,sub:[o.person,o.place].filter(Boolean).join(' · '),icon:<Building2 size={18}/>,select:()=>go('files',o.id)})),
    ...b.actions.filter(t=>hit(t.title,t.note,t.owner,t.outcome?.summary)).slice(0,7).map(t=>({key:t.id,type:'行动',title:t.title,sub:t.owner+' · '+mmdd(t.due),icon:<ListChecks size={18}/>,select:()=>show({type:'task',id:t.id},true)})),
    ...b.facts.filter(f=>hit(f.quote,f.source,f.scope,f.value,label(f.metric))).toReversed().slice(0,8).map(f=>({key:f.id,type:'证据',title:b.orgs.find(o=>o.id===f.org)?.name+' · '+label(f.metric,b.sectors.find(s=>s.id===f.sid)),sub:f.quote,icon:<FileText size={18}/>,select:()=>show({type:'evidence',id:f.id},true)})),
    ...b.sectors.filter(s=>hit(s.name,s.process,s.aliases)).map(s=>({key:s.id,type:'产业',title:s.name,sub:s.about,icon:<Layers3 size={18}/>,select:()=>go('insight',s.id)})),
  ]
  const list=term?options:options.slice(0,5)
  const [index,setIndex]=useState(0)
  return <Sheet title="查找" sub={b.name} className="global-find">
    <div className="quick-filter"><Search size={17}/><input value={text} autoFocus placeholder="搜企业、原话、数字、研判或行动…" aria-label="全局搜索" onChange={e=>{setText(e.target.value);setIndex(0)}} onKeyDown={e=>{
      if(e.nativeEvent.isComposing)return
      if(e.key==='Enter')list[index]?.select()
      if(e.key==='ArrowDown'||e.key==='ArrowUp'){
        e.preventDefault();const i=(index+(e.key==='ArrowDown'?1:list.length-1))%Math.max(1,list.length)
        setIndex(i);document.getElementById('search-item-'+i)?.scrollIntoView({block:'nearest'})
      }
    }}/></div>
    <div className="search-results scrollable">
      {!list.length&&<Empty title="没有找到这条记录"><Button kind="light" onClick={()=>show({type:'ask',initial:text},true)}>把问题交给梦泽</Button></Empty>}
      {list.map((x,i)=><button key={x.type+x.key} id={'search-item-'+i} onMouseEnter={()=>setIndex(i)} onClick={()=>x.select()} className={index===i?'highlight':''}>
        {x.icon}<span className="flex1"><b>{x.title}</b><small>{x.sub}</small></span><span className="muted">{x.type}</span></button>)}
    </div>
  </Sheet>
}
function Entry({d}:{d:Diary}){
  const {b,go,show}=useDesk()
  const packet=b.handoffs?.find(k=>k.at===d.at&&k.action===d.action&&d.title.startsWith('交接 · '))
  const flag=d.title.includes('改判')||d.title.includes('撤回')||d.title.includes('更新策略')
  return <div className={'trace-item '+(flag?'revised':'')}>
    <span>{mmdd(d.at)} {time(d.at)}　·　{d.actor}　·　{b.sectors.find(s=>s.id===d.sid)?.name}</span>
    <b>{d.title}</b>
    <p>{d.detail}</p>
    <div className="entry-links">
      {packet&&<button onClick={()=>show({type:'relay',sid:packet.sid,received:packet.id})}>打开交接袋 </button>}
      {d.inquiry&&<button onClick={()=>go('cases',d.inquiry)}>查看研判 </button>}
      {d.org&&<button onClick={()=>go('files',d.org)}>主体档案 </button>}
      {d.action&&<button onClick={()=>show({type:'task',id:d.action!})}>查看行动 </button>}
    </div>
    <Sources ids={d.refs} max={2}/>
  </div>
}
export function HistoryPanel({sid,org,inquiry}:{sid?:string,org?:string,inquiry?:string}){
  const {b,go}=useDesk()
  const o=b.orgs.find(x=>x.id===org)
  const q=b.inquiries.find(x=>x.id===inquiry)
  const items=b.diary.filter(d=>(!sid||d.sid===sid)&&(!org||d.org===org||d.refs.some(i=>b.facts.find(f=>f.id===i)?.org===org))&&(!inquiry||d.inquiry===inquiry||d.refs.some(i=>q?.versions.some(v=>v.refs.includes(i))))).toReversed()
  const title=o?.name??q?.question??b.sectors.find(x=>x.id===sid)?.name??b.name
  return <Sheet title="经办记录" sub={title} width="side" footer={<Button kind="border" onClick={()=>go('journal')}>全部交接记录</Button>}>
    {items.length?<div className="trace-list">{items.map(d=><Entry d={d} key={d.id}/>)}</div>:<Empty title="还没有经办记录"/>}
  </Sheet>
}
export function Journal(){
  const {b,go,show,route}=useDesk()
  const [sid,setSid]=useState(b.sectors.find(s=>s.id===route.id)?.id??'')
  const focus=sid||b.diary.findLast(x=>x.title.includes('改判')||x.title.includes('更新策略')||x.action&&b.actions.find(t=>t.id===x.action)?.followTrial)?.sid||b.sectors[0].id
  const [search,setSearch]=useState('')
  const [category,setCategory]=useState('全部')
  const due=b.actions.filter(t=>t.status==='open'&&(!sid||t.sid===sid)).sort((x,y)=>x.due.localeCompare(y.due))
  const diary=b.diary.filter(d=>(!sid||d.sid===sid)&&(!search||(d.title+d.actor+d.detail).toLowerCase().includes(search.toLowerCase())))
    .filter(d=>category==='全部'||category==='行动'&&d.action||category==='判断'&&(d.inquiry||d.actor==='梦泽')||category==='证据'&&d.org&&d.refs.length).toReversed()
  const latest=diary.find(d=>d.title.includes('改判')||d.title.includes('更新策略'))
  return <div className="page wrap enter">
    <PageTitle title="交接记录" sub={b.area+'　/　当前经办人 '+b.owner}><Button onClick={()=>show({type:'brief'})} icon={<FileText size={17}/>}>生成交接单</Button></PageTitle>
    <Thread key={focus} sid={focus} inquiry={route.part}/>
    <div className="row journal-head spread">
      <div className="sector-tabs scrollable">{['全部','判断','证据','行动'].map(x=><button key={x} className={category===x?'active':''} onClick={()=>setCategory(x)}>{x}</button>)}</div>
      <div className="row journal-filters"><div className="quick-filter"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="搜原因或经办人…" aria-label="搜索交接记录"/></div>
        <select aria-label="筛选产业" value={sid} onChange={e=>setSid(e.target.value)}><option value="">全部产业</option>{b.sectors.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></div>
    </div>
    <div className="case-layout journal">
      <div className="paper journal-main">
        {diary.length?<div className="trace-list">{diary.map(d=><Entry d={d} key={d.id}/>)}</div>:<Empty title="没有符合条件的记录"/>}
      </div>
      <aside className="vstack">
        {latest&&<div className="step-card"><div className="row"><Mark size={22}/>最近一次调整</div><h3>{latest.title}</h3><p>{latest.detail}</p>
          {latest.inquiry&&<Button size="sm" kind="border" onClick={()=>go('cases',latest.inquiry)}>回到研判 </Button>}</div>}
        <section className="paper handoff-side">
          <h3>接下来做什么</h3>
          {due.map(t=><button className="log-row" key={t.id} onClick={()=>show({type:'task',id:t.id})}><CalendarDays size={16}/><span className="flex1">{t.title}<span>{t.owner} · {relative(t.due)}</span></span></button>)}
          {!due.length&&<p className="muted">当前没有未完行动。</p>}
        </section>
      </aside>
    </div>
  </div>
}
function BriefCase({q}:{q:Inquiry}){
  const {b}=useDesk()
  const a=assess(b,q.sid,q.plan)
  const d=diagnose(a)
  const t=q.turns.at(-1)
  const current=q.versions.at(-1)!
  const prior=q.versions.at(-2)
  const fresh=t&&answerTag(b,t.plan??q.plan)===t.basedOn
  const follow=b.actions.filter(x=>x.inquiry===q.id)
  const sources=unique([...a.relevant,...a.slow.flatMap(x=>x.refs),...a.slots.refs,...(t?.refs??[])]).map(k=>b.facts.find(f=>f.id===k)).filter(f=>f!=null)
  return <>
    <h1>{q.question}</h1>
    <p className="brief-sub">{a.s.name} · 第 {q.versions.length} 版　{fullDate(today(current.at))}　{q.disposition?.version===current.id?'经办意见 · '+q.disposition.kind:'待会商'}</p>
    {isScenario(q.plan)&&<p className="brief-alert">情景试算　{scenarioWords(q.plan,a)}。未写入企业事实。</p>}
    <h2>一　当前判断</h2>
    <h3>{a.title}</h3><p>{a.line} {a.support}。</p>
    {q.disposition?.version===current.id&&<p>经办意见　{q.disposition.reason}</p>}
    {prior&&<p>上版为“{prior.title}”。本次更新源于{current.reason}。</p>}
    {fresh&&t&&<><h3>{isScenario(t.plan??q.plan)?'补充假设':'会商摘录'}　{t.q}</h3><p>{t.answer}</p></>}
    <h2>二　订单与园区</h2>
    <p>年产能 {num(a.cap)} {a.s.unit}，项目方约谈门槛 {pct(a.rate)}，需要 {num(a.threshold)} {a.s.unit}。已核实转单量 {num(a.verifiedVolume)} {a.s.unit}。</p>
    <table><thead><tr><th>主体</th><th>采用口径</th><th>计入数量</th></tr></thead><tbody>
      {a.rows.map(r=><tr key={r.org.id}><td>{r.org.name}</td><td>{r.basis}</td><td>{num(r.amount)} {a.s.unit}</td></tr>)}
    </tbody></table>
    {a.resources.map(r=><p key={r.m}>{label(r.m)}　{num(r.available.n)}，需求 {num(r.need)}，{r.rest==null?'待核实':r.rest<0?'缺口 '+num(-r.rest):'剩余 '+num(r.rest)} {r.m==='space'?'㎡':'kVA'}。</p>)}
    <h2>三　对接对象与下一步</h2>
    {candidateLines(a).map(x=><p key={x.o.id}>{x.text}</p>)}
    {a.gaps.slice(0,3).map(g=><p key={g.org.id+g.metric}>待问　{g.org.name} · {g.question}</p>)}
    <p>行动建议　{a.next}。{d.sub}</p>
    {follow.map(t=><p key={t.id}>{t.title}　{t.owner} · {t.due} · {{open:'待跟进',done:'已完成',paused:'暂停',withdrawn:'已撤回'}[t.status]}<br/>{t.outcome?.summary??t.note}</p>)}
    <h2>四　核查出处</h2>
    {sources.map((f,i)=><div className="cite" key={f.id}><b>{i+1}．{b.orgs.find(o=>o.id===f.org)?.name} · {label(f.metric,a.s)}　{displayValue(f,a.s)}</b>
      <p>{f.source}　{f.date}　{recordKind(f)}　{f.scope}{expired(f)?'　已过期':''}</p><p>{f.quote}</p>{f.correction&&<p>{f.actor}校订　{displayValue({...f,value:f.correction.prior},a.s)} → {displayValue(f,a.s)}{f.correction.note?'　'+f.correction.note:''}</p>}</div>)}
  </>
}
function BriefHandoff(){
  const {b}=useDesk()
  const tasks=b.actions.filter(x=>x.status==='open'||x.status==='paused').sort((a,b)=>a.due.localeCompare(b.due))
  return <>
    <h1>{b.area}产业工作交接单</h1><p className="brief-sub">{b.name}　·　{b.inquiries.length} 项研判　·　{tasks.length} 项未完行动</p>
    <h2>一　接下来要做的事</h2>
    {tasks.map(t=><div className="cite" key={t.id}><h3>{t.status==='paused'?'已暂停　':''}{t.title}</h3><p>{t.owner}　{t.due} 前　{b.sectors.find(s=>s.id===t.sid)?.name}</p><p>{t.note}</p></div>)}
    {!tasks.length&&<p>暂无未完行动。</p>}
    <h2>二　目前的判断</h2>
    {b.inquiries.toReversed().map(q=>{
      const v=q.versions.at(-1)!,prev=q.versions.at(-2)
      return <div className="cite" key={q.id}><h3>{q.question}</h3>
        <p>{isScenario(q.plan)?'情景假设 · ':''}{v.title}。{v.line}</p>
        {prev&&<p>此前判断　{prev.title}。改变依据　{v.reason}</p>}
        {q.disposition&&<p>经办人意见　{q.disposition.kind} · {q.disposition.reason}{q.disposition.version!==v.id?'（旧版意见，需复核）':''}</p>}
      </div>
    })}
    <h2>三　关键结果与待核事项</h2>
    {b.sectors.map(s=>{
      const a=assess(b,s.id),d=diagnose(a)
      return <div className="cite" key={s.id}><h3>{s.name} · {d.action}</h3><p>{d.sub}</p>
        {a.actions.filter(t=>t.outcome).slice(-3).map(t=><p key={t.id}>{t.title}　{t.outcome?.summary}</p>)}
        {a.gaps.slice(0,5).map(g=><p key={g.org.id+g.metric}>{g.org.name} · {g.why}。{g.question}</p>)}</div>
    })}
  </>
}
export function download(name:string,content:string,mime='text/html;charset=utf-8'){
  const url=URL.createObjectURL(new Blob([content],{type:mime}))
  const a=document.createElement('a')
  a.href=url;a.download=name.replace(/[\\/:*?"<>|]/g,'-')
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
export function Brief({inquiry}:{inquiry?:string}){
  const {b,toast}=useDesk()
  const q=b.inquiries.find(x=>x.id===inquiry)
  const article=useRef<HTMLElement>(null)
  const name=b.area+(q?'招商会商单':'产业工作交接单')
  const copy=async()=>{
    try{
      await navigator.clipboard.writeText(article.current!.innerText);toast('已复制全文')
    }catch{download(name+'.txt','\ufeff'+article.current!.innerText,'text/plain;charset=utf-8');toast('已另存为文本')}
  }
  const html=()=>{
    const content='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>梦泽 · '+(q?'招商会商单':'产业交接单')+'</title><style>'+briefStyles+'</style></head><body>'+article.current!.outerHTML+'</body></html>'
    download('梦泽-'+name+'-'+today()+'.html',content)
    toast('已导出，可离线阅读或打印')
  }
  return <Sheet width="large" title={q?'招商会商单':'产业工作交接单'} className="brief-sheet" footer={<>
    <Button kind="link" size="sm" icon={<ClipboardCopy size={15}/>} onClick={copy}>复制全文</Button>
    <Button kind="border" icon={<Printer size={16}/>} onClick={()=>window.print()}>打印</Button>
    <Button icon={<Download size={16}/>} onClick={html}>导出单页</Button></>}>
    <article ref={article} className="mz-print">
      <div className="letterhead">梦泽　/　{b.area}<span>{b.demo?'演练材料 · 虚拟企业与项目':'地方工作档案'}</span></div>
      {q?<BriefCase q={q}/>:<BriefHandoff/>}
      <footer>整理人　{b.owner}　　生成日期　{fullDate(today())}　　{b.demo?'仅供演练':'本地留存'}</footer>
    </article>
  </Sheet>
}
