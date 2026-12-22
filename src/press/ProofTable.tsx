import {useEffect,useMemo,useRef,useState} from 'react'
import { ArrowRight, ArrowLeft, ChevronLeft, ChevronRight, Rotate3D, X, CircleCheck, CircleX } from 'lucide-react'
import {Badge,IconButton,Mark} from '../ui.tsx'
import {Type} from '../Type.tsx'
import {useDesk} from '../store.tsx'
import type {Action,Delivery} from '../../shared/types.ts'
import {num} from '../../shared/format.ts'
import {materialSound} from '../sounds.tsx'
import {Pouch} from './pouch.tsx'
import type {Table} from './turntable.ts'
import type {Proof} from './proof-print.ts'
import {receiptPlate} from './proof-print.ts'
import './proof.css'

export type SampleLine=Delivery&{name:string,style:number,title:string,prior:number|null}
type Options={
  task:Action,lines:SampleLine[],index:number,open:(n?:number)=>void,
  change?:(index:number,next:Partial<SampleLine>)=>void,returnText?:string
}
function Specimen({p,rear,flip}:{p:Proof,rear:boolean,flip:(r:boolean)=>void}){
  const mesh=useRef<HTMLCanvasElement>(null)
  const artwork=useRef<HTMLCanvasElement>(null)
  const [ok,ready]=useState(false)
  const stage=useRef<Table|undefined>(undefined)
  const current=useRef({p,rear,flip})
  current.current={p,rear,flip}
  useEffect(()=>{
    const el=mesh.current!
    let dead=false
    const unavailable=(e:Event)=>{e.preventDefault();if(!dead)ready(false)}
    el.addEventListener('webglcontextlost',unavailable)
    void Promise.all([import('./turntable.ts'),document.fonts.ready]).then(async ([{mountTable}])=>{
      if(dead)return
      const gpu=el.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})
      const helper=gpu?undefined:(await import('./cpu-proof.ts')).dryProof
      if(dead)return
      stage.current=mountTable(el,current.current.p,current.current.rear,(r)=>current.current.flip(r),helper)
      ready(true)
    }).catch(()=>{})
    return()=>{
      dead=true
      el.removeEventListener('webglcontextlost',unavailable)
      stage.current?.dispose();stage.current=undefined
    }
  },[])
  useEffect(()=>{stage.current?.set(p)},[p.id,p.passed,p.days,p.prior,p.code,p.owner])
  useEffect(()=>{stage.current?.flip(rear)},[rear])
  useEffect(()=>{
    if(ok||!rear)return
    const c=artwork.current?.getContext('2d')
    if(c)c.drawImage(receiptPlate(p),0,0)
  },[p,rear,ok])
  return <div className={'pack-table '+(ok?'solid':'flat')}>
    <canvas className="proof-draw" ref={mesh} aria-label={'可转动样袋 · '+p.name+' · '+(rear?'回单面':'图案面')} tabIndex={ok?0:-1}
      onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();flip(!rear)}}}/>
    {!ok&&<button onClick={()=>flip(!rear)} className="simple-proof" aria-label="翻面">{rear?<canvas width={1024} height={1408} ref={artwork}/>:<Pouch job={p}/>}</button>}
  </div>
}

export function ProofTable({lines,index,task,open,change,returnText}:Options){
  const {b}=useDesk()
  const [rear,turn]=useState(!change)
  const ref=useRef<HTMLDivElement>(null)
  const row=lines[index]
  const total=lines.length
  const go=(n:number)=>{
    materialSound.cue('sheet',n)
    open((n+total)%total)
  }
  const close=()=>open(undefined)
  const flip=(side:boolean)=>{
    if(rear!==side)materialSound.cue('wrapper',index)
    turn(side)
  }
  const p=useMemo<Proof>(()=>({
    ...row,id:row.org,active:true,
    area:b.area,target:task.target??7,provider:b.orgs.find(o=>o.id===task.org)?.name??'本地服务方',
    owner:task.owner,code:task.id.replace(/-/g,'').slice(0,6).toUpperCase()+'-'+String(index+1).padStart(2,'0'),
    hours:task.plannedHours!=null?task.plannedHours/total:undefined,demo:b.demo
  }),[row,b,task,index,total])
  const saves=p.prior==null?null:p.prior-p.days
  const ontime=p.days<=p.target&&p.days>0
  useEffect(()=>{
    ref.current?.focus({preventScroll:true})
    const escape=(e:KeyboardEvent)=>{
      if(e.isComposing||e.key!=='Escape')return
      e.preventDefault();e.stopPropagation()
      close()
    }
    document.addEventListener('keydown',escape,true)
    return()=>document.removeEventListener('keydown',escape,true)
  },[])
  const choosePass=(passed:boolean)=>{
    if(change){
      if(passed!==row.passed){change(index,{passed});materialSound.cue(passed?'choose':'latch')}
      if(!rear)flip(true)
    }
  }
  return <div ref={ref} tabIndex={-1} className="proof-table" onKeyDown={e=>{
    if((e.target as HTMLElement).tagName==='INPUT')return
    if(e.key==='ArrowLeft')go(index-1)
    if(e.key==='ArrowRight')go(index+1)
  }}>
    <div className="press-top">
      <div className="row"><Mark size={24}/><span>{change?'核对样袋':'留存样袋'}</span><i/>{p.provider}</div>
      <IconButton label="收起样品" onClick={close}><X size={20}/></IconButton>
    </div>
    <div className="proof-interior scrollable">
      <div className={'sample-view sample-tone-'+p.style}>
        <div className="sample-decal"/>
        <Specimen p={p} rear={rear} flip={flip}/>
        <div className="sample-controls">
          <button onClick={()=>flip(!rear)}><Rotate3D size={18}/>{rear?'翻回正面':'翻到袋背'}</button>
          <span>{rear?'试单回单':'打样图案'}　/　可拖动</span>
        </div>
      </div>
      <div className="proof-side">
        <div className="warehouse-id">样号　{p.code}</div>
        <div className="proof-heading" key={p.id}>
          <h2><Type>{p.name}</Type></h2><span>{p.title}</span>
        </div>
        <div className="proof-dates">
          <div><span>原交期</span><div><strong><Type>{num(p.prior)}</Type></strong> 天</div></div>
          <ArrowRight size={23} strokeWidth={1.45}/>
          <div className={ontime?'good':'bad'}><span>本次交样</span><div><strong><Type>{num(p.days)}</Type></strong> 天</div></div>
        </div>
        <p className="proof-goal"><Type>{!p.days?'请补交样天数':!ontime?'比目标晚了 '+num(p.days-p.target)+' 天':saves!=null&&saves>0?'少等 '+num(saves)+' 天，赶上了 '+num(p.target)+' 天交样的要求':'在要求的 '+num(p.target)+' 天内完成'}</Type></p>
        <div className="proof-inspect">
          <span>样袋验收</span>
          {change?<div className="proof-toggle">{[true,false].map(v=><button key={String(v)} aria-pressed={v===p.passed} onClick={()=>choosePass(v)}>{v?<CircleCheck size={15}/>:<CircleX size={15}/>}{v?'通过':'未通过'}</button>)}</div>:<Badge tone={p.passed?'':'red'}>{p.passed?'通过':'未通过'}</Badge>}
        </div>
        {(!p.passed||!ontime)&&(change?
          <label className="return-reason edit-reason">{!p.passed?'退回原因':'超期原因'}<input maxLength={120} placeholder={!p.passed?'如封口需要返工':'如旺季排单延后'} value={p.note} onChange={e=>change(index,{note:e.target.value})}/></label>:
          <div className="return-reason"><Type>{p.note||(!p.passed?'退回原因待查。':'核对排单和换版用时。')}</Type></div>)}
        <div className="sample-thumbs">{lines.map((item,i)=><button aria-label={'核对'+item.name+'样品'} aria-pressed={index===i} onClick={()=>go(i)} key={item.org}>
          <Pouch job={{id:item.org,style:item.style,active:true,title:item.title,name:item.name}}/>
          <span>{item.title}</span>
        </button>)}</div>
        <div className="proof-nav">
          <button onClick={close}><ArrowLeft size={16}/>{returnText??(change?'返回回单':'返回行动')}</button>
          {total>1&&<><span>{index+1} / {total}</span><IconButton label="上一份样品" onClick={()=>go(index-1)}><ChevronLeft size={17}/></IconButton><IconButton label="下一份样品" onClick={()=>go(index+1)}><ChevronRight size={17}/></IconButton></>}
        </div>
      </div>
    </div>
  </div>
}
