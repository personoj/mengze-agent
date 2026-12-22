import {useEffect,useState}from'react'
import {FileCheck2,ScanSearch,FileText,MapPin,Clock3,Lightbulb,ClipboardCheck}from'lucide-react'
import {Reorder}from'../work/Reorder.tsx'
import {useDesk}from'../store.tsx'
import {council}from'../../shared/council.ts'
import {proposal}from'../../shared/mandate.ts'
import {assess}from'../../shared/analysis.ts'
import {num,mmdd,pct}from'../../shared/format.ts'
import {Type,Prose}from'../Type.tsx'
import {Dial}from'../model/Dial.tsx'
import {ParkModel,Stamp}from'../model/Tearoff.tsx'
import {Pouch}from'../press/pouch.tsx'
import {sampleRecords}from'../press/Receipt.tsx'
import {LocalNetwork}from'./LocalNetwork.tsx'
import type{Hearing}from'../../shared/hearing.ts'
import type{Sheet}from'./record.ts'

export function SharedWork({h,revisit}:{h:Hearing,revisit:()=>void}){
 const [ready,reveal]=useState(false)
 const {p}=h
 const changed=h.appointment?.status==='withdrawn'
 return <div className={'shared-work '+(ready?'map-available':'')}>
   <button className="work-receipt" onClick={revisit}>
     <span><Type>{p.buyer}可转 {num(p.row.amount,3)} {p.unit}</Type></span>
     <b><Type>覆盖率 {pct(p.a.load,p.rate)}</Type></b>
     <span className="work-decision"><Type>{changed?'原约谈':'新线约谈'}</Type>{changed?<Stamp word="已撤回"/>:<b>暂缓</b>}</span>
   </button>
   <LocalNetwork h={h} ready={reveal}/>
 </div>
}

export function PostTrial({h}:{h:Hearing}){
 const {b,show}=useDesk()
 const {a}=h.p
 const result=a.result
 if(!result)return null
 const rows=sampleRecords(b,result,true)
 return <div className="w-next-cycle">
   <div className="outcome-caption"><span><Type>{result.outcome?.count} 份回单 · {mmdd(result.due)} 复盘</Type></span><b><Type>平均交期从 {num(a.waitAvg)} 天到 {num(result.outcome?.days)} 天</Type></b></div>
   <div className="w-receipts">{rows.map((t,i)=>
     <button key={t.org} className={t.passed&&t.days<=(result.target??7)?'ontime':'late'} onClick={()=>show({type:'task',id:result.id,sample:i})}>
       <Pouch job={{id:t.org,name:t.name,active:true,style:t.style,title:t.title}}/>
       <span><Type>{t.name}</Type></span><strong><Type>{t.days} 天　{!t.passed?'退回':t.days>(result.target??7)?'逾期':'通过'}</Type></strong>
     </button>
   )}</div>
   <Reorder a={a}/>
 </div>
}

export function Assignment({s}:{s:Sheet}){
 const {b,show}=useDesk()
 const current=council(b)
 const step=assess(b,s.cite??current.order[0])
 const plan=proposal(b,step.s.id)
 const [power,space]=step.resources
 const id=power.available.fact?.id
 const place=space.rest!=null&&space.rest>=0?'厂房余 '+num(space.rest,3)+' ㎡':'核对可用厂房'
 return <div className="w-assignment paper-pile">
   <div className="w-document-heading"><FileCheck2 size={22}/><Type>{step.s.name} · {step.lead?.name}</Type><span>接续委托</span></div>
   <h2><Type>{plan.title}</Type></h2>
   <div className="accommodate">
    <div className="yard-once"><ParkModel power={power.rest??undefined} space={space.rest??undefined}/><b><Type>{place}</Type></b></div>
    <div className="readout"><Dial supply={power.available.n??0} draw={power.need??0} max={Math.max(power.need??0,power.available.n??0,1)}/><b><Type>{power.rest==null?'电力待核验':power.rest<0?'还缺 '+num(-power.rest)+' kVA':'电力有余量'}</Type></b></div>
   </div>
   <button className="next-meter" onClick={()=>id&&show({type:'evidence',id})}><FileText size={18}/><Type>园区可用 {num(power.available.n)} kVA　项目需要 {num(power.need)} kVA</Type></button>
 </div>
}
