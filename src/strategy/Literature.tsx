import {Fragment,useState} from 'react'
import { BookMarked, Check, ChevronDown, FilePlus2, Globe2, History, Search, X } from 'lucide-react'
import {clips,filesFor,inOrder,lastReview,references,type Paper,focusGoal} from '../../shared/planning.ts'
import {mmdd,time,today} from '../../shared/format.ts'
import {useDesk} from '../store.tsx'
import {Type,Prose} from '../Type.tsx'
import {Sheet,Field,Button,IconButton,Empty} from '../ui.tsx'
import {Clip,Emblem,offices,type Office} from './Emblems.tsx'
import {materialSound} from '../sounds.tsx'
import './literature.css'

export function AgentName({office,detail,size=44}:{office:Office,detail?:string,size?:number}){
 return <div className="agent-who">
   <Emblem office={office} size={size}/><span><b><Type>{offices[office]}</Type></b>{detail&&<small><Type>{detail}</Type></small>}</span>
 </div>
}
function Quoted({doc}:{doc:Paper}){
 const [a,b]=doc.mark?doc.quote.split(doc.mark):[doc.quote]
 return <blockquote><Prose>{a}{doc.mark&&<mark>{doc.mark}</mark>}{doc.mark&&b!=null?doc.quote.slice(a.length+doc.mark.length):''}</Prose></blockquote>
}
export function Folio({doc,open}:{doc?:Paper,open:()=>void}){
 const {b}=useDesk()
 const done=doc&&lastReview(b,doc.id)?.used
 return <button className="folio-cover" onClick={open} aria-label={doc?'核对规划原文':'收录规划'}>
   <div className="folio-wood"><div className="folio-ribs"/>
      <span/><span/><span/><span/>
   </div>
   <div className="folio-deck"><i/><i/><i/></div>
   <div className="folio-paper" key={doc?.id??'blank'}>
     <Clip/>
     <div className="folio-mast"><Type>{doc?.issuer??b.area}</Type></div>
     <div className="folio-nr"><Type>{doc?.index||'本地资料'}</Type></div>
     <div className="folio-rule"/>
     {doc?<><h3><Type>{doc.title.replace('湖北省人民政府关于《','').replace('》的批复','批复')}</Type></h3>
       <Quoted doc={doc}/><div className="printed-lines"><i/><i/><i/></div>
       {done&&<span className="folio-mark"><Type>已核</Type></span>}
     </>:<><h3>收录规划原文</h3><div className="printed-lines"><i/><i/><i/><i/></div></>}
   </div>
   <div className="folio-band">
     <span><Emblem office="info" size={42}/><Type>产业信息助手</Type></span>
     <b><Type>{doc?'核对原文':'添加资料'}</Type></b>
   </div>
 </button>
}
export function Literature({id}:{id?:string}){
 const {b,save,show,back,busy,toast,route}=useDesk()
 const docs=inOrder(filesFor(b),focusGoal(b))
 const [active,turn]=useState(id??docs[0]?.id)
 const [note,update]=useState('')
 const [past,toggle]=useState(false)
 const [query,search]=useState('')
 const [entire,expand]=useState(false)
 const view=docs.find(p=>p.id===active)??docs[0]
 const history=b.readings?.filter(r=>r.doc===view?.id).toReversed()??[]
 const reviewed=history[0]
 const custom=b.papers?.find(t=>t.id===view?.id)
 const records=references(b)
 const corpus=docs.filter(d=>[d.title,d.quote,d.issuer,d.mark,d.lesson,d.index,d.short,d.extent].join('').toLowerCase().includes(query.trim().toLowerCase()))
 const keep=async(used:boolean)=>{
   if(!view)return
   const fresh=await save({type:'read',doc:view.id,used,note})
   if(!fresh)return
   materialSound.cue(used?'stamp':'sheet')
   update('');toggle(false)
   if(route.view==='insight'&&used){back();return}
   toast(used?'已确认引文与适用范围':'本期暂不引用，保留原资料')
 }
 const add=()=>show({type:'addPaper'})
 const title=custom?'本地原文':view?.topic==='enterprise'?'企业披露':view?.topic==='history'?'历史材料':'规划原文'
 const live=records.some(p=>p.id===view?.id)
 return <div className="sheet large lit-sheet">
   <div className="lit-header">
     <AgentName office="info" detail={b.area+' · 规划与公开资料'} size={49}/>
     <Button kind="border" onClick={add} icon={<FilePlus2 size={18}/>}>收录资料</Button>
     <IconButton label="关闭" onClick={back}><X size={22}/></IconButton>
   </div>
   {!view?<div className="lit-empty"><Empty title="还没有收录本地规划"><Button onClick={add}>添加首份资料</Button></Empty></div>:
   <div className="lit-body">
    <aside className="lit-index">
      <label className="lit-query"><Search size={18}/><input placeholder="搜索标题、机构或原句" aria-label="搜索规划" value={query} onChange={e=>search(e.target.value)}/></label>
      <div className="lit-items scrollable">
       {corpus.map((d,i)=>{
         const checked=lastReview(b,d.id)
         return <button key={d.id} aria-pressed={active===d.id} onClick={()=>{
           if(active!==d.id)materialSound.cue('sheet',i%6)
           turn(d.id);update('');toggle(false);expand(false)
         }}>
           <span><Type>{d.short}</Type>{checked?.used?<Check size={17}/>:checked?<small>已暂停</small>:null}</span>
           <b><Type>{d.title.replace('湖北省人民政府关于《','').replace('》的批复','批复')}</Type></b>
           <em><Type>{d.date.replaceAll('-','.')}</Type></em>
         </button>
       })}
       {!corpus.length&&<Empty title="没有找到相符资料"/>}
      </div>
    </aside>
    <section className="lit-focus scrollable" key={view.id}>
     <div className="lit-page">
       <div className="lit-info"><span><Type>{title} · 摘录</Type></span><span><Type>{view.index}</Type></span></div>
       <h2><Type>{view.title}</Type></h2>
       <p className="lit-issuer"><Type>{view.issuer}　·　{view.date.replaceAll('-','.')}</Type></p>
       <div className="lit-divider"/>
       <p className="lit-section"><Type>{view.section}</Type></p>
       <Quoted doc={view}/>
       {custom&&<><button className="lit-body-open" onClick={()=>expand(!entire)}><Type>{entire?'收起全文':'查看录入原文'}</Type><ChevronDown size={15}/></button>{entire&&<p className="lit-original">{custom.body}</p>}</>}
       <div className="lit-scope"><Type>{view.extent}</Type>{view.url&&<a href={view.url} target="_blank" rel="noreferrer noopener"><Globe2 size={16}/><Type>发布页</Type></a>}</div>
       {reviewed?.used&&<span className="folio-mark"><Type>已核</Type></span>}
     </div>
     <div className="lit-read">
       <h3><Type>{live?'本期引用':reviewed?'已暂停引用':custom?'待核摘句':'仅供查阅'}</Type>{reviewed&&<small><Type>{reviewed.actor} · {mmdd(reviewed.at)} {time(reviewed.at)}</Type></small>}</h3>
       <p><Type>{view.lesson}</Type></p>
       <p className="lit-limits"><Type>{view.limit}</Type></p>
       {reviewed?.note&&<p><Type>{reviewed.actor}　{reviewed.note}</Type></p>}
       {!!history.length&&<button className="lit-body-open" onClick={()=>toggle(!past)}><History size={16}/><Type>核对记录 {history.length}</Type><ChevronDown size={15}/></button>}
       {past&&history.map(x=><p key={x.id} className="lit-history"><Type>{mmdd(x.at)}　{time(x.at)}　{x.actor}　{x.used?'确认引用':'暂停引用'}　{x.note}</Type></p>)}
     </div>
    </section>
   </div>}
   {view&&<div className="lit-choices sheet-foot">
     <input aria-label="核对说明" value={note} onChange={e=>update(e.target.value)} placeholder="补充适用范围或核对说明" maxLength={220}/>
     {live&&<Button kind="quiet" disabled={busy} onClick={()=>keep(false)}>暂不引用</Button>}
     {(!reviewed?.used||note.trim())?<Button disabled={busy} onClick={()=>keep(true)} icon={<Check size={17}/>}>{reviewed?.used?'保存说明':reviewed?'重新采用':'核对并采用'}</Button>:
     <Button onClick={back}>完成核对</Button>}
   </div>}
 </div>
}
export function AddPaper(){
 const {b,save,back,busy,show}=useDesk()
 const [title,name]=useState(''),[issuer,who]=useState(''),[section,where]=useState(''),[date,when]=useState(today())
 const [extent,area]=useState(b.area),[url,link]=useState(''),[body,put]=useState('')
 const [index,pick]=useState(0)
 const options=clips(body)
 const valid=!![title,issuer,section,extent,body].every(s=>s.trim())&&!!date&&date<=today()&&(!url||/^https?:\/\/[^ ]+\.[^ ]+$/.test(url))&&!!options[index]
 const store=async()=>{
   const fresh=await save({type:'paper',title,issuer,section,date,extent,url,body,index})
   if(fresh)show({type:'literature',id:fresh.papers?.at(-1)?.id},true)
 }
 return <Sheet title="收录地方资料" sub="产业信息助手 · 从本地原文摘取条款" className="lit-input" footer={<><Button kind="quiet" onClick={back}>取消</Button><Button loading={busy} disabled={!valid} onClick={store}>存为待核资料</Button></>}>
   <div className="grid-2">
     <Field name="文件标题" wide><input value={title} onChange={e=>name(e.target.value)} maxLength={150}/></Field>
     <Field name="发布机构"><input value={issuer} onChange={e=>who(e.target.value)} maxLength={120}/></Field>
     <Field name="发布日期"><input type="date" value={date} max={today()} onChange={e=>when(e.target.value)}/></Field>
     <Field name="章、节或页码"><input value={section} onChange={e=>where(e.target.value)} maxLength={140}/></Field>
     <Field name="适用地区与范围"><input value={extent} onChange={e=>area(e.target.value)} maxLength={140}/></Field>
     <Field name="原文链接（可选）" wide><input type="url" value={url} maxLength={1500} onChange={e=>link(e.target.value)}/></Field>
     <Field name="原文" wide><textarea rows={4} value={body} onChange={e=>{put(e.target.value);pick(0)}} maxLength={12000} placeholder="粘贴需要留存的原文段落"/></Field>
   </div>
   {!!options.length&&<div className="lit-candidates"><h3>选取引文</h3>{options.map((x,i)=><button key={i} aria-pressed={index===i} onClick={()=>pick(i)}><BookMarked size={18}/><span>{x.quote}<small>{x.lesson}</small></span>{index===i&&<Check size={18}/>}</button>)}</div>}
 </Sheet>
}
