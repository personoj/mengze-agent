import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft,BookOpen,Download,ExternalLink, FileText, Minus, Plus, Search, X } from 'lucide-react'
import type { Paper } from '../../shared/planning.ts'
import { useDesk } from './desk.ts'
import { Mark } from './Identity.tsx'
import './gazette.css'

// Facsimiles from the provincial gazette, with text rectangles measured on
// the unmodified pages. The marker is a UI layer, never baked into a scan.
type Scan={first:number,anchor:number,issue:string,box:number[]}
const scans:Record<string,Scan>={
 'xg-25':{first:6,anchor:7,issue:'2025 年第 9 号',box:[39.421,18.613,7.009,1.354]},
 'hb-2':{first:10,anchor:30,issue:'2025 年第 6 号',box:[14.758,77.279,6.765,1.355]}
}
// Keep official source links available when local PDF facsimiles are excluded.
const bundled=import.meta.glob('/public/gazette/*.webp')
for(const [id,scan] of Object.entries(scans)){
 if(!bundled['/public/gazette/'+id+'-'+scan.anchor+'.webp'])delete scans[id]
}
const issue=(doc:Paper)=>doc.index.replace(/\s+号/,'号')
const nameOf=(doc:Paper)=>doc.id==='xg-25'?'孝感市国土空间总体规划批复':doc.title.replace(/（[0-9]{4}—[0-9]{4}年）/,'')
const quoted=(doc:Paper)=>['wh-26','hb-23'].includes(doc.id)?'湖北省人民政府关于印发《'+doc.title+'》的通知':doc.title
const src=(doc:Paper,n:number)=>'/gazette/'+doc.id+'-'+n+'.webp'
const normal=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\s()《》【】〔〕\[\]“”]/g,'')
const matches=(doc:Paper,value:string)=>normal([quoted(doc),doc.issuer,doc.index,doc.section,doc.date,doc.extent,doc.quote,doc.short].join(' ')).includes(normal(value))
function PaperQuote({doc}:{doc:Paper}){
 const phrase=doc.mark
 const i=doc.quote.indexOf(phrase)
 return <blockquote>{i<0||!phrase?doc.quote:<>{doc.quote.slice(0,i)}<mark>{phrase}</mark>{doc.quote.slice(i+phrase.length)}</>}</blockquote>
}

function Facsimile({paper,scan}:{paper:Paper,scan:Scan}){
 const [page,set]=useState(scan.anchor)
 const [zoom,scale]=useState(1)
 const [loaded,seen]=useState(0)
 const viewport=useRef<HTMLDivElement>(null)
 const box=scan.box
 const locate=()=>{
    const el=viewport.current
    if(!el)return
    const target=page===scan.anchor
    el.scrollTop=target?Math.max(0,el.scrollHeight*box[1]/100-el.clientHeight*.30):0
    el.scrollLeft=target&&zoom>2?Math.max(0,el.scrollWidth*(box[0]+box[2]/2)/100-el.clientWidth*.5):0
 }
 useLayoutEffect(()=>{
    const pane=viewport.current
    if(!pane||loaded!==page)return
    locate()
    // The full-page viewer and split panel share this same original folio.
    const resize=new ResizeObserver(locate)
    resize.observe(pane)
    return ()=>resize.disconnect()
 },[loaded,page,zoom,scan])
 return <section className="mg-scan">
   <div className="mg-scanline">
    <div>{[1,scan.first,scan.anchor].map(p=><button key={p} aria-pressed={p===page} onClick={()=>{set(p);if(page===p)locate()}}>{p===1?'目录':p===scan.anchor?'引文':'发文'} · {p}</button>)}</div>
    <span><button aria-label="缩小原件" disabled={zoom<=1} onClick={()=>scale(v=>v-.5)}><Minus size={17}/></button>
     <button onClick={()=>{scale(1);locate()}}>{zoom*100}%</button>
     <button aria-label="放大原件" disabled={zoom>=3} onClick={()=>scale(v=>v+.5)}><Plus size={17}/></button></span>
   </div>
   <div className="mg-folio" ref={viewport} tabIndex={0} aria-label="公报原页">
    <div style={{width:(zoom*100)+'%'}}>
     <img key={page} src={src(paper,page)} alt={'《湖北省人民政府公报》'+scan.issue+' 第'+page+'页'} onLoad={()=>seen(page)} onError={()=>seen(-1)}/>
     {loaded===page&&page===scan.anchor&&<i style={{left:box[0]+'%',top:box[1]+'%',width:box[2]+'%',height:box[3]+'%'}}/>}
    </div>
   </div>
   <footer>湖北省人民政府公报 · {scan.issue}<a download={'湖北省人民政府公报'+scan.issue+'.pdf'} href={'/gazette/'+paper.id+'.pdf'}><Download size={17}/>整期 PDF</a></footer>
 </section>
}
export function Gazette({docs,initial=''}:{docs:Paper[],initial?:string}){
 const [active,select]=useState(initial)
 const [query,search]=useState('')
 const [pageMode,readPage]=useState(false)
 const [desk,s]=useDesk()
 const list=useRef<HTMLDivElement>(null)
 const restore=useRef({y:0,key:''})
 const current=docs.find(d=>d.id===active)
 const found=useMemo(()=>docs.filter(d=>matches(d,query)),[docs,query])
 const back=()=>{readPage(false);select('')}
 useLayoutEffect(()=>{
  const base=list.current?.closest<HTMLElement>('.mz-panel-body,.mz-res-body,.mk-inside')
  if(!base)return
  base.scrollTop=current?0:restore.current.y
  if(!current&&restore.current.key)list.current?.querySelector<HTMLButtonElement>('[data-doc="'+CSS.escape(restore.current.key)+'"]')?.focus({preventScroll:true})
 },[active])
 useEffect(()=>{
  if(!current)return
  const esc=(e:KeyboardEvent)=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();back()}}
  document.addEventListener('keydown',esc,true)
  return ()=>document.removeEventListener('keydown',esc,true)
 },[current])
 const open=(p:Paper)=>{
   restore.current={y:list.current?.closest<HTMLElement>('.mz-panel-body,.mz-res-body,.mk-inside')?.scrollTop??0,key:p.id}
   select(p.id)
 }
 const scan=current&&scans[current.id]
 if(current)return <section ref={list} className="mg-reader">
    <nav><button onClick={back}><ArrowLeft size={19}/>返回台账</button>
     {scan&&<button className="mg-quick" onClick={()=>{readPage(v=>!v);const pane=list.current?.closest<HTMLElement>('.mz-panel-body,.mz-res-body,.mk-inside');if(pane)pane.scrollTop=0}}>{pageMode?'摘录与解读':'公报原页'}</button>}
     <span>{current.extent}</span>
     {/^https?:\/\//.test(current.url)&&<a href={current.url} rel="noreferrer" target="_blank">原始出处<ExternalLink size={17}/></a>}</nav>
    <div className={'mg-reading'+(scan?' has-scan':'')+(pageMode?' show-page':'')}>
     <div>
      <article className="mg-paper">
       <header>{current.issuer}</header>
       <div className="mg-ref">{issue(current)}<time>{current.date}</time></div>
       <h2>{quoted(current)}</h2>
       <div className="mg-locate"><BookOpen size={18}/>原文摘录</div>
       <PaperQuote doc={current}/>
       <div className="mg-section">{current.section}</div>
      </article>
      <section className="mg-note">
        <h3><Mark size={24}/>梦泽解读</h3>
        <p>{current.lesson}</p>
        <details><summary>适用范围</summary><p>{current.limit}</p></details>
        <button className="mz-link" onClick={()=>desk.bring('请依据《'+nameOf(current)+'》'+(current.index?'（'+issue(current)+'）':'')+'，说明“'+current.quote+'”对本项目有什么影响？',s.focusSid)}>引用到对话</button>
      </section>
     </div>
     {scan&&<Facsimile paper={current} scan={scan}/>}
    </div>
 </section>
 return <section className="mg-ledger" ref={list}>
  <div className="mg-index">
   <div><span className="mg-spine"/><h2>文件台账</h2><span>{found.length} 份</span></div>
   <label className="mz-filter"><Search size={19}/><input value={query} onChange={e=>search(e.target.value)} placeholder="文件名、文号或原文" aria-label="检索文件"/>{query&&<button type="button" onClick={()=>search('')} aria-label="清空检索"><X size={17}/></button>}</label>
  </div>
  {found.length?<div className="mg-stack">{found.map((p)=>{
    const image=scans[p.id]
    return <button className="mg-row" key={p.id} data-doc={p.id} onClick={()=>open(p)}>
     <span className={'mg-book'+(image?' printed':'')}>{image?<img src={src(p,image.first)} alt=""/>:<FileText size={26} strokeWidth={1.4}/>}</span>
     <span className="mg-title"><b>{nameOf(p)}</b><span>{p.issuer} <em>{issue(p)}</em></span></span>
     <time>{p.date}</time><span className="mg-view">查阅</span>
    </button>
   })}</div>:<div className="mz-no">未找到符合条件的文件</div>}
 </section>
}
