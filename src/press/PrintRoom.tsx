import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, Check, FileText, LoaderCircle, Maximize2, Minimize2, Pause, PencilLine, Play, RotateCcw, Rotate3D, UserRound, X } from 'lucide-react'
import type { ActionDraft } from '../../shared/schema.ts'
import type { Book } from '../../shared/types.ts'
import { assess,diagnose } from '../../shared/analysis.ts'
import { mmdd, num, plus, today,unique } from '../../shared/format.ts'
import { useDesk } from '../store.tsx'
import { Badge, Button, Field, IconButton, Mark } from '../ui.tsx'
import { materialSound, SoundButton } from '../sounds.tsx'
import { Type } from '../Type.tsx'
import { actorIndex } from '../model/Confluence.tsx'
import { Pouch } from './pouch.tsx'
import { briefName, getMaster } from './art.ts'
import type { WorkOrder } from './art.ts'
import type { FilmPoint, PressController } from './render.ts'
import './press.css'

import { workFor,receivePress } from './prepare.ts'
export function Sample({job,className=''}:{job:WorkOrder,className?:string}){
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const c=ref.current?.getContext('2d')
    if(c)c.drawImage(getMaster(job),0,0,512,704)
  },[job.name,job.style,job.title])
  return <div className={'physical-pack '+className}>
    <canvas width={512} height={704} ref={ref} aria-hidden="true"/>
    <span/><i/>
  </div>
}
function FallbackPress({jobs,playing}:{jobs:WorkOrder[],playing:boolean}){
  return <div className={'simple-press '+(playing?'running':'')}>
    <img src="/pack.png" alt="软包装数码打样设备"/>
    <div className="swatch">{jobs.filter(j=>j.active).map(j=><Sample key={j.id} job={j}/>)}</div>
  </div>
}
export type PressPlan={count:number,hours:number,target:number,owner:string,due:string,valid:boolean,ready:boolean}
export type OnDesk={
  approve?:()=>Promise<void>
  adjust?:()=>void
  update:(selection:PressPlan)=>void
  change?:(x:{owner?:string,target?:number,due?:string,count?:number})=>void
}
export function PressRoom({fields,desk}:{fields:ActionDraft,desk?:OnDesk}){
  const {b,save,back,busy,show,toast,go,clear}=useDesk()
  const a=useMemo(()=>assess(b,fields.sid),[b,fields.sid])
  const orders=useMemo(()=>workFor(a),[a])
  const [jobs,setJobs]=useState(()=>fields.participants?.length?orders.map(job=>({...job,active:fields.participants!.includes(job.id)})):orders)
  const revisit=fields.recheckOf&&a.impact?.check?.retry?a.impact.check:undefined
  const retry=revisit&&jobs.some(job=>job.active&&job.id===revisit.buyer.id)?revisit:undefined
  const [hover,focus]=useState(-1)
  const [pin,highlight]=useState<(FilmPoint&{change?:boolean})|undefined>(undefined)
  const flash=useRef(0)
  const [expanded,expand]=useState(false)
  const [playing,play]=useState(false)
  const [ready,readyNow]=useState(false)
  const [simple,useSimple]=useState(false)
  const [edit,editing]=useState(false)
  const [owner,setOwner]=useState(fields.owner)
  const [due,setDue]=useState(fields.due)
  const [created,setCreated]=useState('')
  const [target,setTarget]=useState(fields.target??7)
  const working=jobs.filter(t=>t.active)
  const chosen=a.slow.filter(w=>working.some(t=>t.id===w.org.id))
  const avg=chosen.length?chosen.reduce((a,x)=>a+x.current,0)/chosen.length:a.waitAvg
  const hours=working.length*(a.batchHours.n??0)
  const total=a.slots.n
  const available=total!=null&&total>=hours&&hours>0
  const count=working.length
  const company=a.provider?.name||'本地印厂'
  const canvas=useRef<HTMLDivElement>(null)
  const controller=useRef<PressController|undefined>(undefined)
  const watchdog=useRef(0)
  const live=useRef({jobs,hours,hover})
  live.current={jobs,hours,hover}
  const updateModel=useCallback(()=>controller.current?.update(live.current.jobs,live.current.hours,live.current.hover),[])
  useEffect(()=>{
    let stopped=false
    const stage=canvas.current!
    let panel:HTMLCanvasElement|undefined
    const lost=(e:Event)=>{if(stopped)return;e.preventDefault();panel?.remove();useSimple(true);readyNow(true)}
    void receivePress(company,jobs,hours).then(hw=>{
      if(stopped){hw?.view.dispose();return}
      if(!hw){useSimple(true);readyNow(true);return}
      controller.current=hw.view
      panel=hw.canvas
      panel.addEventListener('webglcontextlost',lost)
      stage.insertBefore(panel,stage.firstChild)
      if(live.current.jobs!==jobs||live.current.hover>=0)updateModel()
      readyNow(true)
    })
    return()=>{
      stopped=true
      panel?.removeEventListener('webglcontextlost',lost)
      panel?.remove()
      controller.current?.dispose();materialSound.stopPress();clearTimeout(watchdog.current);clearTimeout(flash.current)
    }
  },[])
  useEffect(()=>{updateModel()},[jobs,hours,hover])
  function animate(){
    if(playing){controller.current?.pause();materialSound.stopPress();play(false);clearTimeout(watchdog.current);return}
    materialSound.cue('feed')
    play(true)
    controller.current?.play(()=>play(false))
    clearTimeout(watchdog.current)
    watchdog.current=window.setTimeout(()=>play(false),simple?2200:3900)
  }
  function hoverPiece(at?:FilmPoint){
    clearTimeout(flash.current)
    focus(at?.index??-1)
    highlight(at)
  }
  function toggle(i:number,at?:FilmPoint,touch=false){
    if(created||busy)return
    const list=jobs.map((v,j)=>i===j?{...v,active:!v.active}:v)
    materialSound.cue(list[i].active?'choose':'latch')
    setJobs(list)
    if(at){
      hoverPiece({...at})
      highlight({...at,change:true})
      flash.current=window.setTimeout(()=>hoverPiece(touch?undefined:at),1240)
    }else hoverPiece()
  }
  useEffect(()=>{
    controller.current?.bind(created||busy?undefined:{
      point:hoverPiece,select:(point,touch)=>toggle(point.index,point,touch)
    })
  },[ready,created,busy,jobs])
  useEffect(()=>{hoverPiece()},[created,expanded])
  const pointed=pin?jobs[pin.index]:undefined
  const submit=async()=>{
    if(busy||created||!count||!owner.trim()||!due||target<=0||!available)return
    materialSound.ready()
    const participants=working.map(x=>x.id)
    const refs=unique([...a.slots.refs,...a.batchHours.refs,...a.slow.filter(w=>participants.includes(w.org.id)).flatMap(w=>w.refs),...diagnose(a).cost.refs])
    const note=(retry?retry.details+' ':'')+`请${company}与${working.map(r=>r.name).join('、')}各试 1 批。锁定 ${num(hours)} 小时，先定材料、保密和验收标准。自资料齐备至交样不超过 ${target} 天，逐批核实是否通过。`
    const next=await save({...fields,recheckOf:retry?fields.recheckOf:undefined,title:revisit&&!retry?a.s.service+'试单':fields.title,target,owner,due,org:a.provider?.id,refs,note,participants})
    if(!next)return
    focus(-1);editing(false);expand(false);setCreated(next.actions.at(-1)!.id)
    controller.current?.reset()
    if(playing){controller.current?.pause();play(false)}
    materialSound.cue('feed')
    play(true);controller.current?.play(()=>play(false))
    clearTimeout(watchdog.current)
    watchdog.current=window.setTimeout(()=>play(false),3600)
  }
  const presented=useRef(false)
  useEffect(()=>{
    if(!desk)return
    desk.approve=submit
    desk.adjust=()=>editing(o=>!o)
    desk.change=(data)=>{
      if(data.target&&data.target>0&&data.target<=365)setTarget(data.target)
      if(data.owner?.trim())setOwner(data.owner.trim())
      if(data.due)setDue(data.due)
      if(data.count!=null&&data.count>0&&data.count<=jobs.length)setJobs(old=>old.map((j,i)=>({...j,active:i<data.count!})))
    }
    desk.update({count,hours,target,owner,due,valid:!!(available&&due&&owner.trim()&&target&&!busy&&!created),ready})
    // Run the actual press preview when its controller is attached.
    if(ready&&!presented.current&&available&&!created&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
       presented.current=true;animate()
    }
  },[desk,count,hours,target,owner,due,available,busy,created,ready,jobs])
  const backTo=()=>{if(created){clear();show({type:'task',id:created})}else back()}
  const quantity=['','一家','两家','三家','四家'][count]||num(count)+' 家'
  const title=created?'试单已进入行动簿':retry&&count===1?retry.buyer.name+' · '+retry.verb:!count?'选出第一批试单':(count===1?'先试一版':quantity+'各打一版')+'，'+(target===7?'七':num(target)+' ')+'天能交吗？'
  const mode=created?'已安排':playing?'模拟走带':available?'排期可行':'机时待核'
  return <div className={'press-room '+(expanded?'large-stage ':'')+(created?'filed':'')}>
    <div className="press-top">
      <div className="row"><Mark size={25}/><span><Type>{fields.adopt?'采纳方案':'共享打样'}</Type></span><i/><Type>{company}</Type></div>
      <div className="row smallgap"><SoundButton/><IconButton label="关闭" onClick={created?clear:back}><X size={20}/></IconButton></div>
    </div>
    <div className="press-container scrollable">
      <div className="print-view">
        <div className="press-room-title"><h2 key={title}><Type>{title}</Type></h2>
          <p><Type>{created?owner+' 负责跟进，'+mmdd(due)+' 前看首批交期和验收。':retry?retry.focus+'复验仍按 '+num(target)+' 天交样。':`现有打样平均等 ${num(avg)} 天。试着把它压到 ${num(target)} 天。`}</Type></p>
        </div>
        <div ref={canvas} className={'device-area '+(ready?'ready':'')} onKeyDown={e=>{
            if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){
              e.preventDefault();controller.current?.turn(e.key==='ArrowLeft'?-.17:e.key==='ArrowRight'?.17:0,e.key==='ArrowUp'?.1:e.key==='ArrowDown'?-.1:0)
            }
          }}>
          <div className="device-backdrop"/>
          {!!pointed&&pin&&!created&&<div aria-hidden="true" key={pointed.id} className={'film-pin '+(pointed.active?'included':'excluded')+(pin.change?' changed':'')}
            style={{left:Math.min(.82,Math.max(.18,pin.x))*100+'%',top:Math.max(.29,pin.y)*100+'%'}}>
            <div key={String(pointed.active)}><b><Type>{pointed.name}</Type></b>
              <small><Type>{pin.change?(pointed.active?'排入':'空出'):(pointed.active?'点按移出':'点按排入')} {num(a.batchHours.n)} 小时</Type></small>
            </div><i/><span/>
          </div>}
          {(simple||!ready)&&<FallbackPress jobs={jobs} playing={playing}/>}
          {!ready&&<div className="press-loading"><LoaderCircle className="spin" size={15}/>准备样稿</div>}
          {created&&!playing&&<div className="ready-chip"><Check size={15}/>已排 {count} 批 · {num(hours)} 小时</div>}
        </div>
        <div className="device-controls">
          <button onClick={animate} disabled={!ready||!count} className="run-press">{playing?<Pause size={15}/>:<Play size={15}/>}<Type>{playing?'暂停走带':'试走一版'}</Type></button>
          {!simple&&<>
            <span><Rotate3D size={17}/>{!created&&<em>点样稿排单 · </em>}拖动旋转</span>
            <IconButton label="恢复视角" onClick={()=>controller.current?.reset()}><RotateCcw size={16}/></IconButton>
            <IconButton label={expanded?'收起样机':'放大样机'} onClick={()=>expand(!expanded)}>{expanded?<Minimize2 size={16}/>:<Maximize2 size={16}/>}</IconButton>
          </>}
        </div>
      </div>
      <div className="print-side">
        <div className="row spread">
          <h3><Type>{created?(retry?'复验安排':'首批试单'):(retry?'复验对象':'选取试单')}</Type><span><Type>{count} / {jobs.length}</Type></span></h3>
          <span className={'press-status '+(playing?'live':'')}><i/><Type>{mode}</Type></span>
        </div>
        <div className="print-tickets">
          {jobs.map((j,i)=><button className={'print-ticket '+(j.active?'chosen':'')+(hover===i?' pointing':'')} key={j.id} aria-pressed={j.active}
            onClick={()=>toggle(i)} onMouseEnter={()=>{if(!created){highlight(undefined);focus(i)}}} onMouseLeave={()=>hoverPiece()} disabled={!!created||busy}>
            <Pouch job={j}/>
            <span className="flex1"><b><Type>{j.name}</Type></b><small><Type>{j.title}　·　{num(a.batchHours.n)} 小时</Type></small></span>
            {created?<Badge>{j.active?'待验收':'未排入'}</Badge>:<span className="square-check">{j.active&&<Check size={14}/>}</span>}
          </button>)}
        </div>
        <div className="slot-time" aria-live="polite"><div className="row spread"><b><Type>本轮占用机时</Type></b><span className="hour-text"><strong key={hours}><Type>{num(hours)}</Type></strong><Type> / {num(total)} 小时</Type></span></div>
          <div className="slot-rail">{Array.from({length:Math.min(24,Math.max(1,a.maxBatches??8))},(_,i)=><span key={i} className={i<count?'ink':''}/>)}</div>
          <span><Type>{available?'还可以调配 '+num(total!-hours)+' 小时':'请按剩余机时选择试单'}</Type></span>
        </div>
        {!created?<div className="press-actions">
          <button className="arrange" onClick={()=>editing(!edit)}><UserRound size={15}/>{owner||'填写经办人'}<i/>{due?mmdd(due):'选择日期'} 复盘<PencilLine className="push" size={14}/></button>
          {edit&&<div className="arrange-edit">
            <Field name="经办人"><input value={owner} onChange={e=>setOwner(e.target.value)} maxLength={36}/></Field>
            <Field name="复盘日期"><input type="date" value={due} onChange={e=>setDue(e.target.value)}/></Field>
            <Field name="目标天数"><input type="number" min={1} max={365} value={target||''} onChange={e=>setTarget(+e.target.value)}/></Field>
          </div>}
          <Button loading={busy} onClick={submit} disabled={!available||!due||!owner.trim()||!target} icon={<Check size={17}/>}>{fields.adopt?'采纳并发起试单':'确认发起试单'}</Button>
        </div>:<div className="press-actions">
          <button className="arrange" onClick={backTo}><FileText size={15}/>查看行动安排</button>
          <Button onClick={()=>show({type:'task',id:created,report:true},true)}>{b.demo?'核对样袋回单':'记录试单结果'}</Button>
        </div>}
      </div>
    </div>
  </div>
}
