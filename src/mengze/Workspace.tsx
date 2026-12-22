import { useEffect,useState,useRef } from 'react'
import { PanelsTopLeft, BookOpenText, Check, ChevronDown, Clock3, FileClock, FolderOpen, Globe2, House, MapPin, MessageCircle, MessagesSquare, PanelLeftClose, PanelLeftOpen, Plus, Search, Settings2, X } from 'lucide-react'
import { agents,tools } from '../../shared/meeting.ts'
import { relative,mmdd,today } from '../../shared/format.ts'
import { useDesk } from './desk.ts'
import { current, running } from './types.ts'
import type { Agent,Seat } from './types.ts'
import { people, Mark, Badge, Portrait } from './Identity.tsx'
import { Composer } from './Composer.tsx'
import { Waters } from './Waters.tsx'
import { Prose, Type } from '../Type.tsx'
import { reviewProfile } from './local.ts'

export function Sidebar({compact}:{compact:boolean}){
 const [desk,s]=useDesk()
 const [menu,setMenu]=useState<'profile'|'area'|'find'>()
 const [query,setQuery]=useState('')
 const b=s.boot.book
 const shell=useRef<HTMLElement>(null)
 const recent=s.threads
 useEffect(()=>{
   const hide=(e:PointerEvent)=>{if(!shell.current?.contains(e.target as Node))setMenu(undefined)}
   const keys=(e:KeyboardEvent)=>{
     if(e.key==='Escape')setMenu(undefined)
     if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();desk.set({collapse:false});setMenu('find')}
     if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key.toLowerCase()==='o'){e.preventDefault();desk.newChat()}
   }
   document.addEventListener('pointerdown',hide)
   document.addEventListener('keydown',keys)
   return()=>{document.removeEventListener('pointerdown',hide);document.removeEventListener('keydown',keys)}
 },[desk])
 const menuFind=menu==='find'
 const results=recent.filter(t=>!query||t.title.includes(query)||t.turns.some(m=>m.text.includes(query)))
 const head=compact?'展开侧栏':'收起侧栏'
 return <aside className={'mz-side'+(compact?' is-fold':'')} ref={shell}>
   <div className="mz-brand">
     <button className="mz-logo" onClick={()=>desk.visit('home')} aria-label="梦泽工作台"><Mark size={37}/><strong><Prose>梦泽</Prose></strong></button>
     <button className="mz-ibtn mz-fold" aria-label={head} title={head} onClick={()=>{if(s.tool&&compact){desk.set({wide:false,collapse:false});desk.close()}else desk.set({collapse:!s.collapse})}}>
       {compact?<PanelLeftOpen size={19}/>:<PanelLeftClose size={19}/>}</button>
   </div>
   <button className="mz-place" aria-label="地区档案" onClick={()=>setMenu(v=>v==='area'?undefined:'area')}><MapPin size={16}/><span><Prose>{b.area}</Prose></span><ChevronDown size={13}/></button>
   <div className={'mz-sidebar-inner'+(menuFind?' finding':'')}>
    <nav>
     <button type="button" className={s.view==='home'?'on':''} title="工作台" onClick={()=>desk.visit('home')}><House/><span><Prose>工作台</Prose></span></button>
     <button type="button" className={s.view==='chat'&&s.seat==='联合会商'?'on':''} title="新建联合会商" onClick={()=>desk.newChat()}><MessagesSquare/><span><Prose>联合会商</Prose></span><Plus size={16}/></button>
    </nav>
    <section>
      <h3><Prose>我的智能体</Prose></h3>
      {agents.map(who=><button type="button" key={who} className={s.view==='chat'&&s.seat===who?'on':''} title={who+' · '+people[who].job} onClick={()=>desk.newChat(who)}><Badge who={who} size={30}/><span><b><Prose>{who}</Prose></b><em><Prose>{people[who].short}</Prose></em></span></button>)}
    </section>
    <section>
     <h3><Prose>产业资源</Prose></h3>
     <button type="button" title="研判工具" onClick={()=>{desk.pause();desk.set({catalog:'共生研判'})}}><PanelsTopLeft/><span>研判工具</span><span className="mk-total">{tools.length}</span></button>
     <button type="button" className={s.view==='archive'?'on':''} title="地方档案" onClick={()=>desk.visit('archive')}><BookOpenText/><span><Prose>地方档案</Prose></span></button>
     <button type="button" className={s.view==='flow'?'on':''} title="流空间" onClick={()=>desk.visit('flow')}><Globe2/><span><Prose>流空间</Prose></span></button>
    </section>
    <section className="mz-recents">
     <h3><Prose>最近对话</Prose><button type="button" title="搜索全文 Ctrl K" aria-label="搜索对话" onClick={()=>{setQuery('');setMenu(menuFind?undefined:'find')}}><Search size={16}/></button></h3>
     {menuFind&&<div className="mz-filter"><Search size={15}/><input autoFocus placeholder="搜索完整对话" value={query} onChange={e=>setQuery(e.target.value)}/><button type="button" aria-label="取消搜索" onClick={()=>{setMenu(undefined);setQuery('')}}><X size={14}/></button></div>}
     {results.slice(0,menuFind?1000:35).map(t=><button key={t.id} title={t.title} className={s.view==='chat'&&s.thread===t.id?'on':''} onClick={()=>{desk.reopen(t.id);setMenu(undefined);setQuery('')}}>
       {running(t)?<i className="mz-pulse"/>:t.seat==='联合会商'?<MessagesSquare size={16}/>:<MessageCircle size={16}/>}<span><Prose>{t.title}</Prose></span>
     </button>)}
     {!results.length&&<p><Prose>{query?'没有匹配的对话':'还没有对话'}</Prose></p>}
    </section>
   </div>
   <button className="mz-account" title="工作设置" onClick={()=>setMenu(v=>v==='profile'?undefined:'profile')}>
     <span className="mz-user">{b.owner.slice(0,1)}</span>
     <span><b><Prose>{b.owner}</Prose></b><em><Prose>{reviewProfile?'体验档案':'负责人'}</Prose></em></span>
     <Settings2 size={19}/>
   </button>
   {(menu==='profile'||menu==='area')&&<div className={'mz-menu mz-settings '+menu}>
      <header><b>{menu==='area'?'当前工作地区':'工作设置'}</b><button onClick={()=>setMenu(undefined)} aria-label="关闭设置"><X size={17}/></button></header>
      {menu==='area'?<>
        <p className="mz-locale"><MapPin size={18}/>{b.area} · 演练档案<Check size={17}/></p>
        <p>{b.sectors.map(v=>v.name).join('、')}。演练企业、项目与语音回访均为模拟。本机档案与旧版独立。</p>
        <button type="button" onClick={()=>{desk.visit('archive');setMenu(undefined)}}><FolderOpen size={17}/><Prose>浏览地方档案</Prose></button>
      </>:<>
         <p>回答方式</p>
         <button className={s.local?'':'chosen'} disabled={!s.boot.status.text} onClick={()=>desk.set({local:false})}>DeepSeek · 实时生成{!s.local&&s.boot.status.text&&<Check size={17}/>}</button>
         <button className={s.local?'chosen':''} onClick={()=>desk.set({local:true})}>仅用本地规则{(s.local||!s.boot.status.text)&&<Check size={17}/>}</button>
         <p>{s.local?'仅使用本地证据与测算，模拟回访使用本地演练。':'启用模型时会提交问题和相关证据片段。服务不可用时自动使用本地规则并标明。'}</p>
         <p>会话与补充资料保存在本浏览器。企业通话仅供模拟，不会真实外呼。</p>
      </>}
   </div>}
 </aside>
}

export function Home(){
 const [desk,s]=useDesk()
 const boot=s.boot.book
 const work=s.threads.slice(0,3)
 const assigned=s.tasks.filter(a=>!a.receiptId).slice(-3).reverse()
 const agenda=boot.actions.filter(a=>a.status==='open').sort((a,b)=>a.due.localeCompare(b.due))
 const [list,setList]=useState(false)
 return <div className="mz-home" tabIndex={0} aria-label="工作台内容">
  <div className="mz-cover">
    <Waters enter={()=>desk.visit('park')}/>
    <div className="mz-limit mz-title">
      <div className="mz-welcome"><h1><Type>梦泽</Type></h1><div className="mz-seal" aria-hidden="true">云<br/>梦</div></div>
      <h2><Prose>地方产业发展智能体</Prose></h2>
      <p><Prose>摸清产业家底，研判招商机会，找准发展方向。</Prose></p>
    </div>
  </div>
  <div className="mz-limit mz-baseline">
   <Composer home/>
   <section className="mz-team">
    <div className="mz-headline"><h2><Prose>我的智能体</Prose></h2></div>
    <div className="mz-team-grid">
      {agents.map(who=><button type="button" key={who} className={'mz-person '+people[who].tone} onClick={()=>desk.newChat(who)} aria-label={'与'+who+'单独对话'}>
       <div className="mz-person-bg"/>
       <Portrait who={who}/>
       <div className="mz-person-label"><strong><Prose>{who}</Prose></strong><b><Prose>{people[who].job}</Prose></b>
       <small>{people[who].verb.split('，').map(v=><span key={v}><Prose>{v}</Prose></span>)}</small></div>
      </button>)}
    </div>
   </section>
   <section className="mz-return">
    <div className="mz-headline">
      <h2><Prose>{work.length||assigned.length?'接着办':'待跟进'}</Prose></h2>
      <button onClick={()=>setList(!list)}><Prose>{list?'收起':'全部事项'}</Prose><ChevronDown size={15} style={{rotate:list?'180deg':''}}/></button>
    </div>
    {assigned.map(v=><button key={v.id} className="mz-history-line" onClick={()=>desk.reopen(v.session)}><FileClock size={19}/><b><Prose>{v.subject}</Prose></b><span><Prose>{v.owner}</Prose></span><em><Prose>待回执</Prose></em></button>)}
    {(list?s.threads:work).map(t=><button key={t.id} className="mz-history-line" onClick={()=>desk.reopen(t.id)}>
      <Badge who={t.seat} size={30}/><b><Prose>{t.title}</Prose></b><span><Prose>{t.seat}</Prose></span><em><Prose>{running(t)?'办理中':t.turns.at(-1)?.decision&&!t.turns.at(-1)?.decision?.resolved?'待确认':relative(today(t.updated))}</Prose></em></button>)}
    {(list?agenda:agenda.slice(0,Math.max(0,3-work.length-assigned.length))).map(a=><button key={a.id} className="mz-history-line" onClick={()=>desk.newChat('联合会商',a.title+'。'+a.note,a.sid)}>
       <Clock3 size={18}/><b><Prose>{a.title}</Prose></b><span><Prose>{boot.sectors.find(sector=>sector.id===a.sid)?.name}</Prose></span><em><Prose>{relative(a.due)}</Prose></em>
    </button>)}
   </section>
  </div>
 </div>
}

const starters:Record<Agent,string[]>={
 '知微':['帮我整理走访纪要，核对时间和统计口径。','列出食品包装企业的联系人和职责。','帮我核实禾川食品的可转订单量。','准备一场企业回访。'],
 '衡策':['江城彩印这条新线值得招吗？','比较武汉和深圳与本地的技术联系，招商先走访哪座城市？','精密加工项目的订单能覆盖多少产能？','长澜冷链的厂房和用电条件够吗？'],
 '观澜':['食品包装企业有哪些共同的瓶颈？','根据产业集群与园区共生研究，云梦县属于哪一种模式？','从规划原文里梳理一下地方发展目标。','全县三个产业先抓哪个？为什么？']
}
export function Empty({seat}:{seat:Agent}){
 const [desk]=useDesk()
 return <div className="mz-empty">
  <Portrait who={seat}/>
  <h2><Prose>{people[seat].entry}</Prose></h2>
  <p><Prose>{people[seat].verb+'。'}</Prose></p>
  <div className="mz-prompts">{starters[seat].map((q,i)=><button key={q} onClick={()=>desk.set({seedText:q})}><Prose>{people[seat].subjects[i]}</Prose></button>)}</div>
 </div>
}
