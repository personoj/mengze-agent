import { useState,useEffect,useRef,useMemo } from 'react'
import { ArrowUpRight,Check,Minus,Pause,Play,Plus,RotateCcw } from 'lucide-react'
import { num } from '../../shared/format.ts'
import { assess } from '../../shared/analysis.ts'
import { receivePress,workFor } from '../press/prepare.ts'
import { getMaster } from '../press/art.ts'
import type { WorkOrder } from '../press/art.ts'
import type { PressController } from '../press/render.ts'
import type { Props } from './Tools.tsx'
import { useDesk } from './desk.ts'
import { Readable } from './Readable.tsx'
import { Prose } from '../Type.tsx'

function Art({job}:{job:WorkOrder}){
 const el=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
    if(el.current)el.current.getContext('2d')?.drawImage(getMaster(job),0,0,168,232)
 },[job.id])
 return <canvas ref={el} width="168" height="232" className="mz-sample" aria-hidden/>
}
export default function TrialPress({call,resource}:Props){
 const [desk,s]=useDesk()
 const b=s.boot.book
 const a=useMemo(()=>assess(b,call.frame.sid),[b,call.frame.sid])
 const schedule=useMemo(()=>workFor(a),[a])
 const [jobs,setJobs]=useState(schedule)
 const [over,hover]=useState(-1)
 const [rounds,count]=useState(1)
 const [running,play]=useState(false)
 const [error,unavailable]=useState(false)
 const [loaded,ready]=useState(false)
 const view=useRef<PressController>(undefined)
 const host=useRef<HTMLDivElement>(null)
 const selected=jobs.filter(item=>item.active)
 const plans=selected.length*rounds
 const total=plans*(a.batchHours.n??0)
 const open=a.slots.n??0
 const good=plans>0&&total>0&&open>=total
 const name=a.provider?.name??'本地企业'
 const pack=a.s.id==='pack'
 const label=a.s.service
 const short=a.s.process
 const remaining=open-total
 const target=a.targetAvg
 const choose=(i:number)=>setJobs(items=>items.map((job,n)=>i===n?{...job,active:!job.active}:job))
 function demo(){
    const ctl=view.current
    if(!ctl)return
    if(running){ctl.pause();play(false)}
    else{play(true);ctl.play(()=>play(false))}
 }
 useEffect(()=>{
   if(!host.current||!pack||!schedule.length)return
   const container=host.current
   let active=true
   let canvas:HTMLCanvasElement|undefined
   void receivePress(name,schedule,total).then(result=>{
      if(!active){result?.view.dispose();return}
      if(!result){unavailable(true);return}
      canvas=result.canvas
      container.prepend(canvas)
      const ctl=result.view
      view.current=ctl
      ctl.bind({point:point=>hover(point?.index??-1),select:pt=>choose(pt.index)})
      ready(true)
      if(!matchMedia('(prefers-reduced-motion:reduce)').matches&&good){
        play(true)
        ctl.play(()=>{if(active)play(false)})
      }
   })
   return()=>{active=false;view.current?.dispose();view.current=undefined;canvas?.remove()}
 },[pack,schedule])
 useEffect(()=>{view.current?.update(jobs,total,over)},[loaded,jobs,total,over])
 const text='想在'+name+'安排'+selected.map(j=>j.name).join('、')+'各 '+rounds+' 批'+short+'，需 '+total+' 小时。请评估交付风险和需要的验收条件。'
 return <div className="mz-tool-section mz-shared-press">
   <div className="mz-tool-intro"><div><small>{name} · {label}</small><h2><Prose>{plans?plans+' 批'+short:'选出第一批企业'}</Prose></h2></div><span className={'mz-trial-chip '+(good?'':'hold')}>{!plans?'待选':good?'机时足够':'机时不足'}</span></div>
   {pack&&schedule.length>0&&<div className="mz-press-glass" ref={host}>
     {!loaded&&<div className="mz-no">{error?'设备预览不可用，仍可按机时排产。':'正在构建打样设备…'}</div>}
     <div className="mz-press-tag"><i/>排产模拟</div>
     {loaded&&<div className="mz-press-ops"><button type="button" onClick={()=>view.current?.reset()} title="恢复机位"><RotateCcw size={17}/></button>
       <button disabled={!selected.length} onClick={demo}>{running?<Pause size={15}/>:<Play size={15}/>}{running?'暂停':'走带'}</button></div>}
   </div>}
   <section className="mz-block mz-slots">
    <div className="mz-slot-values"><div><small>占用机时</small><strong>{num(total)} <em>/ {num(open)} 小时</em></strong></div><div><small>每家批次</small><div className="mz-stepper"><button aria-label="减少批次" disabled={rounds<=1} onClick={()=>count(n=>n-1)}><Minus size={16}/></button><b>{rounds}</b><button aria-label="增加批次" disabled={rounds>=24} onClick={()=>count(n=>n+1)}><Plus size={16}/></button></div></div></div>
    <div className="mz-shifts">{Array.from({length:Math.min(36,Math.max(plans,Math.ceil(open/(a.batchHours.n||1))))},(_,i)=><i key={i} className={i<plans?(i+1)*(a.batchHours.n??0)<=open?'taken':'short':''}/>)}</div>
    <div className="mz-slot-note">每批 {num(a.batchHours.n)} 小时，{remaining>=0?'还可协调 ':'超出可排机时 '}{num(Math.abs(remaining))} 小时</div>
    <div className="mz-sample-list">
      {jobs.map((job,i)=><button key={job.id} className={(job.active?'picked':'')+(i===over?' highlighted':'')} aria-pressed={job.active}
       onClick={()=>choose(i)} onMouseEnter={()=>hover(i)} onMouseLeave={()=>hover(-1)}>
       {pack&&<Art job={job}/>}<span><b>{job.name}</b><small>{short} {num(a.slow[i].current)} 天 · 目标 {num(a.slow[i].target)} 天</small></span><i>{job.active&&<Check size={14}/>}</i>
      </button>)}
    </div>
    {!jobs.length&&<p>缺少已知超期的企业，暂不排批次。</p>}
   </section>
   <div className="mz-press-end"><Readable>{good?'机时可排。还需企业确认排期，试单后看能否在 '+num(target)+' 天内合格交付。':'先选参与企业并核实排期。'}试样成功仍需大货审核和买方采购确认。</Readable>
    <button className="mz-secondary" disabled={!plans} onClick={()=>{desk.bring(text,a.s.id)}}>带入会商</button></div>
 </div>
}

