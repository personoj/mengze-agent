import { useMemo, useState, useEffect } from 'react'
import { ArrowRight, ChevronDown, CircleCheck, CircleX, Maximize2, PencilLine, X } from 'lucide-react'
import type { Action, Book, Delivery } from '../../shared/types.ts'
import { currentFacts, mmdd, num, today } from '../../shared/format.ts'
import { assess } from '../../shared/analysis.ts'
import { useDesk } from '../store.tsx'
import { materialSound } from '../sounds.tsx'
import { Type } from '../Type.tsx'
import { Badge, Button, Field, IconButton, Mark } from '../ui.tsx'
import { actorIndex } from '../model/Confluence.tsx'
import { Pouch } from './pouch.tsx'
import { briefName } from './art.ts'
import './receipt.css'
import {ProofTable} from './ProofTable.tsx'

type Line=Delivery&{name:string,style:number,title:string,prior:number|null}
export function sampleRecords(b:Book,t:Action,ok:boolean):Line[]{
  const a=assess(b,t.sid)
  return (t.participants??[]).map((id,i,all)=>{
    const company=b.orgs.find(o=>o.id===id)!
    const style=actorIndex(a,id)
    const goal=t.target??7
    const n=Math.max(1,goal-1+([0,-1,1][i%3]))
    const last=i===all.length-1
    const fact=b.facts.find(f=>t.refs.includes(f.id)&&f.org===id&&f.metric==='lead')
    const previous=typeof fact?.value==='number'?fact.value:null
    const saved=t.outcome?.deliveries?.find(x=>x.org===id)
    return {
      name:company.name,org:id,style,title:briefName(company.name,style),prior:previous,
      days:b.demo?ok?n:last?goal+6:goal+2+i*2:goal,
      passed:b.demo&&(ok||!last),note:b.demo?ok?'按期交样，验收通过。':last?'样袋封口返工，本批未通过。':'排单被延后，已补交。':'',...saved,
    }
  })
}
function pickJob(q:Line){return {id:q.org,style:q.style,title:q.title,name:q.name,active:true}}
export type ReviewState={avg:number,passed:number,early:number,total:number,valid:boolean,expanded:boolean,comment:string}
export type ReceiptBridge={
 update:(s:ReviewState)=>void
 select?:(ok:boolean,spoken?:string)=>void
 choose?:(ok:boolean,spoken?:string)=>void
 commit?:()=>Promise<void>
 change?:(i:number,r:{days?:number,passed?:boolean})=>void
}
export function Receipts({task,cancel,desk}:{task:Action,cancel:()=>void,desk?:ReceiptBridge}){
  const {b,save,busy,go,toast,back,route,clear}=useDesk()
  const [choice,select]=useState<'good'|'delay'|'custom'>(b.demo?'good':'custom')
  const [rows,edit]=useState(()=>sampleRecords(b,task,true))
  const [large,zoom]=useState<number>()
  const [old,zoomLast]=useState<number>()
  const [notes,setNotes]=useState('')
  const estimate=(ok:boolean)=>String(+((task.participants?.length??3)*.7+(ok?0:.4)).toFixed(2))
  const [cost,setCost]=useState(b.demo?estimate(true):'')
  const [custom,setCustom]=useState(!b.demo)
  const total=rows.length
  const passed=rows.filter(x=>x.passed).length
  const target=task.target??7
  const early=rows.filter(x=>x.days<=target).length
  const avg=total?+(rows.reduce((a,x)=>a+x.days,0)/total).toFixed(2):0
  const over=task.plannedCost!=null&&!!cost&&+cost>task.plannedCost
  const complete=passed===total&&early===total&&!over
  const preset=rows.map(x=>x.name+' '+num(x.days)+' 天，'+(x.passed?'验收通过':'未通过')+((!x.passed||x.days>target)&&x.note?.trim()?'（'+x.note.trim().replace(/。$/,'')+'）':'')).join('。')+'。'
  const result=complete?'本轮全部按期通过。':passed<total?'先查退回原因，暂停扩围。':early<total?'仍有超期，查清排队与换版用时。':'核实超支原因，先不扩大。'
  const valid=rows.length&&rows.every(r=>Number.isFinite(r.days)&&r.days>0&&r.days<366)&&(!cost||+cost>=0)
  const set=(index:number,data:Partial<Line>)=>{
    select('custom')
    edit(items=>items.map((x,i)=>i===index?{...x,note:'',...data}:x))
  }
  function choose(ok:boolean,spoken?:string){
    if(!b.demo)return
    desk?.select?.(ok,spoken)
    select(ok?'good':'delay')
    edit(sampleRecords(b,task,ok));setCost(estimate(ok));setNotes('')
  }
  async function submit(){
    if(!valid)return
    const summary=notes.trim()||(preset+result)
    const next=await save({type:'finish',action:task.id,result:{summary,days:avg,pass:passed,count:total,cost:cost?+cost:undefined,
      deliveries:rows.map(({org,days,passed,note})=>({org,days,passed,note}))}})
    if(!next)return
    const after=assess(next,task.sid)
    materialSound.cue(after.completedTrial?'resolve':'hold')
    if(route.view==='cases'&&document.querySelector('.commission-room'))clear()
    else go('insight',task.sid,task.inquiry)
    toast('已保留 '+total+' 份回单与本轮结论')
  }
  useEffect(()=>{
     if(!desk)return
     desk.choose=choose
     desk.commit=submit
     desk.change=(i,r)=>{if(i>=0&&i<rows.length)set(i,r)}
     desk.update({avg,passed,early,total,valid:!!valid&&!busy,expanded:large!=null||old!=null,comment:result})
  },[desk,rows,cost,notes,large,old,busy])
  const parent=task.recheckOf?b.actions.find(x=>x.id===task.recheckOf):undefined
  const earlier=parent?sampleRecords(b,parent,true):[]
  const priorIndex=total===1?earlier.findIndex(d=>d.org===rows[0].org):-1
  const prior=earlier[priorIndex]
  if(parent&&old!=null&&earlier[old])return <ProofTable task={parent} lines={earlier} index={old} open={zoomLast} returnText="返回复验"/>
  if(large!=null&&rows[large])return <ProofTable task={task} lines={rows} index={large} open={zoom} change={set}/>
  const delta=task.baseline==null?null:task.baseline-avg
  return <div className="return-panel">
    <div className="press-top"><div className="row"><Mark size={24}/><span>试单复盘</span><i/>{b.orgs.find(o=>o.id===task.org)?.name??task.title}</div><IconButton label="关闭" onClick={back}><X size={20}/></IconButton></div>
    <div className="return-center scrollable">
      <div className="return-heading">
        <div><h2><Type>{prior?complete?'返工后，复验通过了':!rows[0].passed?'复验仍未通过':'复验通过，交期还得查':complete?total===1?'这批按期交样了':'每一批都赶上了':early===total?'交样赶上了，验收还得查':'有样袋没赶上交期'}</Type></h2>
          <p>目标是在 {num(target)} 天内交样并通过验收。</p></div>
        {b.demo&&<div className="studio-controls"><button className={choice==='good'?'active':''} onClick={()=>choose(true)}>按期交付</button><button className={choice==='delay'?'active':''} onClick={()=>choose(false)}>仍有延误</button></div>}
      </div>
      <div className={'batch-receipts'+(prior?' compare-returns':'')+(total===1&&!prior?' single-return':'')} style={{gridTemplateColumns:'repeat('+Math.min(3,prior?2:total)+',minmax(0,1fr))'}}>
        {prior&&<section className="return-ticket prior-sample">
          <div className="return-titlerow"><strong>{prior.name}</strong><span>上轮退回</span></div>
          <button className="sample-still" onClick={()=>zoomLast(priorIndex)} aria-label="查看上轮退回样袋"><Pouch job={pickJob(prior)}/><Maximize2 size={14}/></button>
          <div className="return-bottom">
            <div className="prior-slip"><CircleX size={15}/>{num(prior.days)} 天交样，验收未通过</div>
            <p title={prior.note}>{prior.note||'退回原因未填写'}</p>
          </div>

        </section>}
        {rows.map((r,i)=><section key={r.org} style={{animationDelay:i*.085+'s'}} className={'return-ticket '+(r.days>target||!r.passed?'late':'')}>
          <div className="return-titlerow"><strong>{r.name}</strong><span>{prior?'本次复验':'0'+(i+1)}</span></div>
          <button className="sample-still" onClick={()=>zoom(i)} aria-label={'查看'+r.name+'样品'}><Pouch job={pickJob(r)}/><Maximize2 size={14}/></button>
          <div className="return-bottom">
            <div className="delivery-number"><span>{prior?'上轮':'原来'} <b>{num(prior?.days??r.prior)}</b> 天</span><ArrowRight size={15}/>
              <span className="delivery-actual"><input type="number" aria-label={r.name+'实际交期'} min={1} max={365} value={r.days||''} onChange={e=>set(i,{days:+e.target.value})}/> 天</span>
            </div>
            <button className={'check-delivery '+(r.passed?'checked':'')} aria-pressed={r.passed} onClick={()=>set(i,{passed:!r.passed})}>
              {r.passed?<CircleCheck size={16}/>:<CircleX size={16}/>}{r.passed?'验收通过':'验收未通过'}<PencilLine size={12}/>
            </button>
          </div>
        </section>)}
      </div>
      <div className={'receipt-figures '+(complete?'success':'problematic')}>
        <div><span>{total===1&&task.baseline!=null?'初访 '+num(task.baseline)+' 天':'平均交期'}</span><b>{num(avg)} 天</b>{delta!=null&&<em>{delta>0?'少等 '+num(delta)+' 天':delta===0?'没有变化':'多等 '+num(-delta)+' 天'}</em>}</div>
        <div><span>按期交样</span><b>{early} / {total} 批</b></div>
        <div><span>验收通过</span><b>{passed} / {total} 批</b></div>
        <div><label htmlFor="outlay">实际支出（万元）</label><div><input id="outlay" type="number" value={cost} min={0} step=".1" placeholder="可选" onChange={e=>{setCost(e.target.value);select('custom')}}/>{task.plannedCost!=null&&<small className={over?'redtext':''}> / 预算 {num(task.plannedCost)}</small>}</div></div>
      </div>
      <div className="receipt-remark">
        <button onClick={()=>setCustom(!custom)}><PencilLine size={14}/>{custom?'收起补充记录':'补充原因'} <ChevronDown size={14}/></button>
        {custom&&<textarea value={notes} onChange={e=>setNotes(e.target.value)} maxLength={1000} placeholder={preset+result} rows={3}/>}
      </div>
    </div>
    <div className="receipt-actions">
      <p>{result}</p><Button kind="quiet" onClick={cancel}>返回</Button><Button disabled={!valid} loading={busy} onClick={submit}>完成复盘并调整策略</Button>
    </div>
  </div>
}
export function DeliveryRecord({task:t,inspect}:{task:Action,inspect?:(n:number)=>void}){
  const {b}=useDesk()
  if(!t.outcome?.deliveries?.length)return null
  const data=sampleRecords(b,t,true)
  return <div className="delivered-entries">
    {data.map((d,index)=><button type="button" aria-label={'查看'+d.name+'留存样袋'} key={d.org} className="row" onClick={()=>inspect?.(index)}><Pouch job={pickJob(d)}/><span className="flex1"><b>{d.name}</b><small>{d.prior!=null?'原 '+num(d.prior)+' 天 · ':''}本次 {num(d.days)} 天{d.note?'　'+d.note:''}</small></span>
      <Badge tone={!d.passed||d.days>(t.target??7)?'gold':''}>{!d.passed?'未通过':d.days>(t.target??7)?'超期':'通过'}</Badge><Maximize2 size={13}/></button>)}
  </div>
}
