import { useEffect, useId, useMemo, useRef, Fragment, type ReactNode } from 'react'
import { anchors } from '../../shared/anchors.ts'
import { label } from '../../shared/format.ts'
import type { Snippet } from '../../shared/extract.ts'
import type { Industry } from '../../shared/types.ts'
import { Type } from '../Type.tsx'
import './source-leaf.css'

function Clasp(){
  const id='metal'+useId().replace(/[^a-z0-9]/g,'')
  return <svg className="wire-clasp" viewBox="-1 -2 39 83" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id={id} x1=".58" x2=".43" y1="0" y2="1">
        {['#705432','#edd596','#c59d58','#f4d690','#906430','#f3d390','#af7c40','#ffe7b1','#b1803c','#e9bd6d','#967135'].map((color,i)=><stop key={i} offset={i/10} stopColor={color}/>)}
      </linearGradient>
      <filter id={id+'sh'} x="-100%" y="-50%" width="300%" height="200%"><feGaussianBlur stdDeviation="1.1"/></filter>
      <path id={id+'loop'} d="M30 21V16A13 13 0 0 0 4 16v43c0 16 21 16 21 0V24c0-10-14-10-14 0v22" strokeLinecap="round"/>
    </defs>
    <use href={'#'+id+'loop'} y="2" x=".75" stroke="#47340f" opacity=".3" strokeWidth="3.9" filter={'url(#'+id+'sh)'}/>
    <use href={'#'+id+'loop'} stroke="#6b451e" strokeWidth="3.6"/>
    <use href={'#'+id+'loop'} x="-.23" y="-.3" stroke={'url(#'+id+')'} strokeWidth="3.05"/>
    <use href={'#'+id+'loop'} x="-.82" y="-.77" stroke="#fff6d9" strokeWidth=".95" opacity=".68"/>
    <circle cx="10.95" cy="46" r="1.21" fill="#9c7d50"/>
  </svg>
}

export function Leaf({heading,origin,source,date,children,review}:{heading:string,origin:string,source:string,date:string,children:ReactNode,review?:boolean}){
  return <div className={'leaf-wrap '+(review?'leaf-read':'leaf-write')}>
    <div className="source-leaf">
      <Clasp/>
      <header>
        <small><i/>{origin}<i/></small>
        <h3><Type>{heading}</Type></h3>
      </header>
      {children}
      <footer><span>{source}</span>{date&&<time dateTime={date}>{date.replaceAll('-',' . ')}</time>}</footer>
    </div>
  </div>
}

export function SourceMarks({items,text,s,focus,setHover,open}:{items:{selected:boolean,snippet:Snippet,value:Snippet['value']}[],text:string,s:Industry,focus?:number,setHover:(i?:number)=>void,open:(i:number)=>void}){
  const marks=useMemo(()=>anchors(text,items.map(x=>x.snippet),s),[text,items,s])
  const ref=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const el=ref.current
    if(!el||focus==null)return
    const mark=el.querySelector<HTMLButtonElement>('button[data-entry="'+focus+'"]')
    if(mark&&el.scrollHeight>el.clientHeight){
      const y=mark.getBoundingClientRect().top-el.getBoundingClientRect().top
      if(y<0||y+mark.offsetHeight>el.clientHeight)el.scrollTo({top:el.scrollTop+y-el.clientHeight/2,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
    }
  },[focus])
  return <div className="leaf-note scrollable" ref={ref}>
    {marks.map(({start,end,idx},i)=>{
      const it=items[idx]
      const name=label(it.snippet.metric,s)
      return <Fragment key={start}>
        {text.slice(marks[i-1]?.end??0,start)}<button className={'leaf-ink'+(focus===idx?' active':'')+(!it.selected?' skipped':'')+(it.value!==it.snippet.value?' adjusted':'')} data-entry={idx} aria-label={'对照'+name+'原文 '+text.slice(start,end)} title={name}
          onMouseEnter={()=>setHover(idx)} onMouseLeave={()=>setHover()} onFocus={()=>setHover(idx)} onBlur={()=>setHover()}
          onClick={()=>open(idx)}>{text.slice(start,end)}</button>
      </Fragment>
    })}{text.slice(marks.at(-1)?.end??0)}
  </div>
}
