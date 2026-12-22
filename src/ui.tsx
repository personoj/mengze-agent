import { intercept,refersTo } from './work/dispatch.ts'
import { InkControl, Type } from './Type.tsx'
import { QuestionTray } from './QuestionTray.tsx'
import { useEffect, useId, useRef, useState } from 'react'
import type { ButtonHTMLAttributes, PropsWithChildren, ReactNode } from 'react'
import { ArrowUp, FileText, LoaderCircle, Phone, Plus, X } from 'lucide-react'
import type { Book, Fact, Id } from '../shared/types.ts'
import { currentFacts, displayValue, expired, label, mmdd, today, recordKind, unique } from '../shared/format.ts'
import { useDesk } from './store.tsx'
export function Mark({size=28}:{size?:number}){
  return <svg className="mark" width={size} height={size} viewBox="0 0 42 42" fill="none" aria-hidden="true">
    <path d="M2 18C12 20 11 8 20 8C28 8 29 16 40 12C34 19 30 20 23 16C14 10 12 23 2 18Z" fill="currentColor"/>
    <path d="M1 23C13 26 14 14 23 20C29 24 32 22 41 18C34 28 28 28 21 25C15 22 9 31 1 23Z" fill="currentColor"/>
    <path d="M4 29C15 33 15 25 23 29C27 31 32 29 37 27C30 35 25 34 21 33C14 31 12 36 4 29Z" fill="currentColor"/>
    <circle cx="30.5" cy="8" r="3.1" fill="#d78350"/>
  </svg>
}
export function Button({children,kind='solid',size='',className='',icon,loading,...rest}:ButtonHTMLAttributes<HTMLButtonElement>&{kind?:'solid'|'border'|'link'|'quiet'|'light'|'danger',size?:'sm'|'lg'|'',icon?:ReactNode,loading?:boolean}){
  return <button {...rest} className={['btn',kind,size,className].join(' ')} disabled={rest.disabled||loading}>{loading?<LoaderCircle className="spin" size={17}/>:icon}<InkControl>{children}</InkControl></button>
}
export function IconButton({label,children,className='',...props}:PropsWithChildren<ButtonHTMLAttributes<HTMLButtonElement>&{label:string}>){
  return <button aria-label={label} title={label} type="button" className={'icon-btn '+className} {...props}>{children}</button>
}
export function Badge({children,tone=''}:PropsWithChildren<{tone?:'gold'|'red'|'muted'|'blue'|''}>){
  return <span className={'badge '+tone}><InkControl>{children}</InkControl></span>
}
export function Dot({kind=''}:{kind?:string}){
  return <i className={'dot '+kind} aria-hidden="true"/>
}
export function Empty({title,desc,children}:{title:string,desc?:string,children?:ReactNode}){
  return <div className="empty"><Mark size={36}/><b>{title}</b>{desc&&<p>{desc}</p>}{children}</div>
}
export function Sheet({title,sub,children,footer,width='normal',close=true,extra,className=''}:{title:ReactNode,sub?:ReactNode,children:ReactNode,footer?:ReactNode,width?:'small'|'normal'|'large'|'side',close?:boolean,extra?:ReactNode,className?:string}){
  const {back}=useDesk()
  return <div className={'sheet '+width+' '+className}>
    <div className="sheet-top"><div><h2><Type>{title}</Type></h2>{sub&&<div className="muted sheet-sub"><Type>{sub}</Type></div>}</div>{extra}{close&&<IconButton label="关闭" onClick={back}><X size={20}/></IconButton>}</div>
    <div className="sheet-body scrollable">{children}</div>
    {footer&&<div className="sheet-foot">{footer}</div>}
  </div>
}
export function Field({name,help,wide,children}:{name:string,help?:string,wide?:boolean,children:ReactNode}){
  return <label className={'field'+(wide?' wide':'')}><span>{name}</span>{children}{help&&<small>{help}</small>}</label>
}
export function PageTitle({title,sub,children}:{title:string,sub?:string,children?:ReactNode}){
  return <div className="page-title"><div>{sub&&<div className="kicker"><Type>{sub}</Type></div>}<h1><Type>{title}</Type></h1></div><div className="row">{children}</div></div>
}
export function Back({action,label}:{action:()=>void,label:string}){
  return <button className="back" onClick={action}><Type>{label}</Type></button>
}
export function Sources({ids,caption,max=3}:{ids:string[],caption?:string,max?:number}){
  const {b,show}=useDesk()
  const [all,setAll]=useState(false)
  const fs=unique(ids).map(i=>b.facts.find(f=>f.id===i)).filter(f=>f!=null)
  if(!fs.length)return null
  return <div className="sources">
    {caption&&<span>{caption}</span>}
    {fs.slice(0,all?undefined:max).map(f=><button className="source-chip" key={f.id} onClick={()=>show({type:'evidence',id:f.id})} title={f.source+' · '+f.quote}><FileText size={13}/>{b.orgs.find(o=>o.id===f.org)?.name} · {label(f.metric,b.sectors.find(s=>s.id===f.sid))}</button>)}
    {!all&&fs.length>max&&<button className="source-chip" onClick={()=>setAll(true)}>+{fs.length-max}</button>}
    {all&&<button className="source-chip" onClick={()=>setAll(false)}>收起</button>}
  </div>
}
export function OrgLink({id}:{id?:string}){
  const {b,go}=useDesk()
  const o=b.orgs.find(o=>o.id===id)
  return o?<button className="inline-link" onClick={()=>go('files',o.id)}>{o.name}</button>:null
}
export function FactState({f}:{f:Fact}){
  const {b}=useDesk()
  if(b.facts.some(x=>x.replaces.includes(f.id)))return <Badge tone="muted">已更新</Badge>
  if(expired(f))return <Badge tone="gold">已过期</Badge>
  if(typeof f.value==='number'&&currentFacts(b.facts).some(x=>x.org===f.org&&x.metric===f.metric&&x.value!==f.value&&x.trust!=='inferred'&&f.trust!=='inferred'&&!expired(x))) return <Badge tone="red">有冲突</Badge>
  return <Badge tone={f.correction?'gold':f.trust==='verified'?'':f.trust==='reported'?'blue':'gold'}>{recordKind(f)}</Badge>
}
export function FactRow({f,showOrg=false}:{f:Fact,showOrg?:boolean}){
  const {b,show}=useDesk()
  const sector=b.sectors.find(s=>s.id===f.sid)!
  return <button className="fact-row" onClick={()=>show({type:'evidence',id:f.id})}>
    <div className="flex1"><div className="row smallgap"><b><Type>{showOrg?b.orgs.find(o=>o.id===f.org)?.name+' · ':''}{label(f.metric,sector)}</Type></b><FactState f={f}/></div>
    <span className="muted"><Type>{mmdd(f.date)} · {f.source}</Type></span></div>
    <span className="value"><Type>{displayValue(f,sector)}</Type></span></button>
}
export function CallButton({org,inquiry,topic,task,children,kind='solid',className=''}:{org:string,inquiry?:string,topic?:string,task?:string,children?:ReactNode,kind?:'solid'|'border'|'link'|'light',className?:string}){
  const {show,b}=useDesk()
  const voice=b.demo
  return <Button className={className} kind={kind} onClick={()=>show(voice?{type:'call',org,inquiry,topic,task}:{type:'write',org,task})} icon={voice?<Phone size={17}/>:<Plus size={17}/>}>{voice?children||'模拟回访':'补充记录'}</Button>
}
export function AskBar({sid,inquiry,home=false,placeholder,current,offer}:{sid?:string,inquiry?:string,home?:boolean,placeholder?:string,current?:string,offer?:ReactNode}){
  const desk=useDesk()
  const {show,b}=desk
  const project=b.inquiries.find(v=>v.id===(inquiry??current))
  const [value,setValue]=useState('')
  const [focus,setFocus]=useState(false)
  const input=useRef<HTMLInputElement>(null)
  const [hide,collapse]=useState(false)
  const id=useId()
  const open=focus&&!hide&&!value.trim()&&!inquiry&&!offer
  const prompt=placeholder??(inquiry?'追问这项判断，或换个条件再算一次…':'说说今天要研判的事…')
  const styled=!value&&!focus&&!inquiry
  useEffect(()=>{
    const handle=(e:KeyboardEvent)=>{
      if(e.key==='/'&&!document.querySelector('[role="dialog"]')&&!['INPUT','TEXTAREA','SELECT'].includes((e.target as HTMLElement)?.tagName)){
        e.preventDefault();input.current?.focus()
      }
    }
    document.addEventListener('keydown',handle);return()=>document.removeEventListener('keydown',handle)
  },[])
  const start=(q:string,scope?:string)=>{
    collapse(true)
    const question=q.trim()
    const parent=inquiry??(!scope&&project&&refersTo(desk,project,question)?project.id:undefined)
    if(scope||!question||!intercept(desk,project,question))show({type:'ask',initial:question,sid:scope??sid,inquiry:parent,auto:!!question})
    setValue('')
    input.current?.blur()
  }
  const edit=(q:string)=>{
    input.current?.focus({preventScroll:true})
    setValue(q);collapse(false)
    requestAnimationFrame(()=>input.current?.select())
  }
  const keys=(e:React.KeyboardEvent<HTMLFormElement>)=>{
    if(e.nativeEvent.isComposing)return
    if(e.key==='Escape'&&focus){
      e.preventDefault()
      if(open){input.current?.focus({preventScroll:true});collapse(true)}
      else input.current?.blur()
    }
    if(!['ArrowDown','ArrowUp'].includes(e.key)||!open)return
    const options=Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('.starter-send,.ask-county,.ask-study'))
    const at=options.indexOf(e.target as HTMLButtonElement),next=at+(e.key==='ArrowDown'?1:-1)
    e.preventDefault()
    if(at<0&&next<0)options.at(-1)?.focus()
    else if(next<0||next>=options.length)input.current?.focus()
    else options[next].focus()
  }
  return <form className={'ask-bar '+(home?'home-ask ':'')+(focus?'focused ':'')+(open?'is-asking':'')} onKeyDown={keys}
    onSubmit={e=>{e.preventDefault();start(value)}}
    onFocus={e=>{if(!e.currentTarget.contains(e.relatedTarget)){setFocus(true);collapse(false)}}}
    onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))setFocus(false)}}>
    <Mark size={home?30:24}/>
    <input ref={input} aria-label={inquiry?'继续追问':'发起研判'} autoComplete="off" aria-controls={open?id:undefined} className={styled?'with-line':''}
      placeholder={open?'今天想弄清哪件事？':prompt} maxLength={1800} value={value} onClick={()=>collapse(false)} onChange={e=>{collapse(false);setValue(e.target.value)}}/>
    {styled&&<span className="ask-placeholder" aria-hidden="true"><Type>{prompt}</Type></span>}
    {!focus&&!value&&!offer&&<kbd>/</kbd>}
    {!value&&offer}
    <IconButton label="发起研判" className="send" onClick={()=>start(value)}><ArrowUp size={21}/></IconButton>
    {open&&<QuestionTray id={id} sid={sid} start={start} edit={edit}/>}
  </form>
}
export function Confirm({title,text,confirm,onOk,cancel}:{title:string,text:string,confirm:string,onOk:()=>void,cancel:()=>void}){
  return <div className="confirm"><h3>{title}</h3><p>{text}</p><div className="row"><Button kind="border" onClick={cancel}>取消</Button><Button onClick={onOk}>{confirm}</Button></div></div>
}
