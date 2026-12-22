import { lazy,Suspense,useMemo,useState } from 'react'
import { ArrowRight, ArrowUpRight, Boxes, Check, ChevronDown, Gauge, History, MapPinned, RotateCcw, SlidersHorizontal, TrendingDown, TrendingUp } from 'lucide-react'
import { num,time } from '../../shared/format.ts'
import type { Plan } from '../../shared/types.ts'
import { estimate } from './evidence.ts'
import type { Order } from './evidence.ts'
import { useDesk } from './desk.ts'
import { current } from './types.ts'
import type { ToolCall } from './types.ts'
import { Readable } from './Readable.tsx'
import { Prose,Type } from '../Type.tsx'
import { Origin } from './Tools.tsx'
const Park=lazy(()=>import('./Park.tsx'))

function evidenceWord(x:Order){
 const item=x.a.s.unit
 if(x.conflict)return '回执数量与对应买方可转量不符。请先核实原订单归属。'
 if(x.a.blocked.length)return x.a.support+'。订单达到约谈线也需要补足园区条件。'
 if(x.unknown&&x.delta<0)return x.unknown.org.name+'的可转量还未核实。'+(x.unknown.gross.n!=null?'上一年度外协 '+num(x.unknown.gross.n)+' '+item+' 暂不纳入。':'需核对未来一年的采购计划。')
 if(x.delta<0&&x.assigned)return '确认分给现有企业的需求已扣除。若保持一期规模，仍需补足可转量。'
 if(x.delta<0)return '可转意向低于项目方的筛选条件。可先与对方核对缩小首期规模的可行性。'
 if(x.delta===0)return '目前恰好过线，任何新增的本地分流都会改变建议。'
 return '再分流超过 '+num(x.delta)+' '+item+' 就会低于约谈线。仍要核实签约与实际交付。'
}
function Balance({x,previous,trial,changed}:{x:Order,previous?:Order,trial:boolean,changed?:string}){
 const {a}=x,u=a.s.unit
 const extent=Math.max(a.cap??1,x.pool,1)
 const fixed=Math.min(x.remaining,x.firmRemaining)
 const ratio=(v:number)=>Math.max(0,Math.min(v/extent*100,100))
 const width=(v:number)=>ratio(v)+'%'
 const cut=ratio(a.threshold??0)
 const diff=previous?+(x.remaining-previous.remaining).toFixed(5):0
 const Diff=diff>=0?TrendingUp:TrendingDown
 const down=x.delta<0||x.conflict||!!a.blocked.length
 return <section className={'mz-block mz-calc mz-balance'+(trial?' scenario':'')+(down?' below':'')}>
   <div className="mz-badge-line"><span>{trial?'情景试算':'年度可争取量'}</span>
     <b>{x.judgement}</b></div>
   <div className="mz-result-n">
     <strong><Type>{num(x.remaining,3)}</Type></strong><em>/ {num(a.cap)} {u}</em>
     <div><Type>{num(x.cover,2)+'%'}</Type><small>覆盖率</small></div>
   </div>
   <div className="mz-ruler">
     <div className="mz-segments">
      <i style={{width:width(fixed)}}/><i style={{width:width(x.remaining-fixed)}}/>
     </div>
     <div className="mz-axis">{Array.from({length:21},(_,i)=><i key={i}/>)}</div>
     <span className="mz-limit-line" style={{left:cut+'%'}}><em style={{transform:'translateX(-'+Math.min(100,Math.max(0,(cut-10)*1.25))+'%)'}}><Prose>{'约谈线 '+num(a.threshold,3)+' '+u}</Prose></em></span>
   </div>
   <div className="mz-legend">
    <span>已核可转 {num(fixed)}</span><span>{trial?'试算':'意向'} {num(x.remaining-fixed)}</span>{!!x.assigned&&<em>{trial?'假设分流':'已分配'} −{num(x.assigned)} {u}</em>}
   </div>
   <div className="mz-take"><b><Prose>{x.residual}</Prose></b><span>{num(a.cap)} × {num(a.rate,2)}% = {num(a.threshold,3)} {u}</span></div>
   {previous&&diff!==0&&<div className="mz-compare-basis">
     <Diff size={19}/><div><small>{changed??'上次可争取量'}</small>
       <strong>{num(previous.remaining)} <ArrowRight size={14}/> {num(x.remaining)} {u}</strong></div>
     <b>{diff>0?'+':'−'}{num(Math.abs(diff))} {u}</b>
   </div>}
 </section>
}
export default function Capacity({call}:{call:ToolCall}){
 const [desk,s]=useDesk(),b=s.boot.book,f=call.frame
 const t=current(s)
 const series=t?.turns.flatMap(r=>r.tools??[]).filter(r=>r.type==='订单测算'&&r.frame.sid===f.sid&&!r.error)??[]
 const index=series.findIndex(r=>r.id===call.id)
 const prior=series.slice(0,Math.max(0,index)).findLast(r=>!r.frame.trial)
 const order=useMemo(()=>estimate(b,f),[b,f])
 const {a}=order,u=a.s.unit
 const [trial,setTrial]=useState(false)
 const [volumes,put]=useState<Record<string,number>>({})
 const [rate,setRate]=useState(a.rate??0)
 const [capacity,setCapacity]=useState(a.cap??0)
 const [assigned,setAssigned]=useState(order.assigned)
 const [tab,look]=useState<'volume'|'map'>('volume')
 const [buyer,select]=useState('')
 const plan:Partial<Plan>={...f.trial,capacity,gate:rate,transfers:{...f.trial?.transfers,...volumes}}
 const frame=trial?{...f,trial:plan,allocated:assigned}:f
 const shown=trial?estimate(b,frame):order
 const bad=shown.conflict||capacity<1||assigned>shown.pool
 const edit=!!f.trial||trial
 const last=trial?order:prior?estimate(b,prior.frame):undefined
 const eligible=order.rows.find(r=>r.record||r.value==null)??order.rows[0]
 const threshold=eligible?Math.max(0,(a.threshold??0)-(order.pool-(eligible.value??0)-order.assigned)):0
 const suggestion=shown.rows.find(r=>r.org.id===eligible?.org.id)
 const previousLabel=trial?'原口径':prior?'上次测算 · '+time(new Date(prior.frame.at).toISOString()):undefined
 function reset(){setTrial(false);put({});setRate(a.rate??0);setCapacity(a.cap??0);setAssigned(order.assigned)}
 function change(org:string,n:number){put(v=>({...v,[org]:Math.max(0,Math.min(1e8,n))}))}
 function submit(){
   const text='@衡策 仅试算'+a.lead?.name+'。'+shown.rows.map(r=>r.org.name+(r.value==null?'待核':num(r.value)+u)).join('、')+'，设计产能 '+num(capacity)+u+'，约谈比例 '+rate+'%，假设分流 '+num(assigned)+u+'。'
   desk.close()
   void desk.send({text,useSid:a.s.id,trial:plan,allocated:assigned,trialRecords:f.records})
 }
 return <div className="mz-tool-section mz-capacity">
  <div className="mz-tool-intro"><div><small>{a.park?.name} · {a.s.name}</small><h2><Prose>{a.lead?.name+' · '+a.s.line}</Prose></h2></div><button className="mz-secondary" onClick={()=>trial?reset():setTrial(true)}>{trial?<RotateCcw size={15}/>:<SlidersHorizontal size={16}/>}{trial?'还原':'试算'}</button></div>
  <div className="mz-cap-tabs">
    <button className={tab==='volume'?'here':''} onClick={()=>look('volume')}><Gauge size={18}/>订单构成</button>
    <button className={tab==='map'?'here':''} onClick={()=>look('map')}><Boxes size={18}/>园区流向</button>
    {prior&&!trial&&<button className="mz-prior" onClick={()=>desk.open(prior)}><History size={16}/>上次测算</button>}
  </div>
  {tab==='volume'?<Balance x={shown} previous={last} trial={edit} changed={previousLabel}/>:<Suspense fallback={<div className="mz-no">正在定位订单去向…</div>}><Park call={{...call,frame:{...frame,intent:'项目评估'}}}/></Suspense>}
  {trial&&<section className="mz-block mz-adjust">
   <h3>调整情景 <small>只影响当前试算</small></h3>
   {eligible&&suggestion&&<div className="mz-variable">
     <div><b>{eligible.org.name}</b><strong>{suggestion.value==null?'待核':num(suggestion.value,3)+' '+u}</strong></div>
     <input type="range" min="0" max={Math.ceil(Math.max(1,threshold*1.5,suggestion.value??0,eligible.gross.n??0))} step={u==='件'?100:1} value={suggestion.value??0}
       aria-label="拖动可转量" onChange={e=>change(eligible.org.id,+e.target.value)}/>
     <button onClick={()=>{const need=(shown.a.threshold??0)-shown.pool+(suggestion.value??0)+assigned;change(eligible.org.id,need)}}>代入临界值</button>
   </div>}
   {order.rows.map(row=><label key={row.org.id}><span>{row.org.name}</span><input aria-label={row.org.name+'可转量'} type="number" min={0} value={volumes[row.org.id]??row.value??''} placeholder="待核" onChange={e=>change(row.org.id,Number(e.target.value))}/>{u}</label>)}
   <label><span>设计产能</span><input type="number" value={capacity} min="1" onChange={e=>setCapacity(Math.min(1e8,Math.max(0,Number(e.target.value))))}/>{u}</label>
   <label><span>项目约谈比例</span><input type="range" value={rate} min={1} max={100} onChange={e=>setRate(+e.target.value)}/>{rate}%</label>
   <label><span>分流总量</span><input type="number" min={0} value={assigned} onChange={e=>setAssigned(Math.max(0,Number(e.target.value)))}/>{u}</label>
   <button className="mz-primary" disabled={bad} onClick={submit}>交给衡策试算</button>
   {bad&&<p>分流不能超过对应可转量，设计产能必须大于零。</p>}
  </section>}
  {tab==='volume'&&<section className="mz-block mz-buyers">
    <h3><Prose>买方明细</Prose></h3>
    {shown.rows.map(r=><div className="mz-row-house" key={r.org.id}><button aria-expanded={buyer===r.org.id} className="mz-data-row" onClick={()=>select(buyer===r.org.id?'':r.org.id)}>
      <b><Prose>{r.org.name}</Prose></b><span>{r.test?'试算':r.confirmed?'已核可转':r.record?'补充意向':'外协总量未计入'}</span><strong><Prose>{r.value==null?'待核':num(r.value)+' '+u}</Prose></strong><ChevronDown size={14}/>
    </button>
    {buyer===r.org.id&&<div className="mz-quotation">
       <small>{r.record?.source??r.open.fact?.source??r.gross.fact?.source}</small>
       <p>{r.record?.text??r.open.fact?.quote??r.gross.fact?.quote??'需补充采购口径。'}</p>
       <small>{r.record?.scope??r.open.fact?.scope??r.gross.fact?.scope}</small>
       {shown.allocated.has(r.org.id)&&<p>本地已分配 {num(shown.allocated.get(r.org.id))} {u}，还可争取 {num((r.value??0)-shown.allocated.get(r.org.id)!)} {u}。</p>}
    </div>}</div>)}
    {!!shown.assigned&&<details className="mz-committed"><summary className="mz-data-row"><b>分流扣减</b><span>{edit?'假设':'买方分配'}</span><strong>−{num(shown.assigned)} {u}</strong><ChevronDown size={14}/></summary>
     <div className="mz-quotation">{edit?'只按当前假设计算。':f.records.filter(v=>['买方分配','交付回执'].includes(v.kind)).map(v=><p key={v.id}><small>{v.scope}</small><br/>{v.text}</p>)}</div></details>}
    <Readable className="mz-tip">{evidenceWord(shown)}</Readable>
  </section>}
  {!trial&&tab==='volume'&&<Origin call={call}/>}
 </div>
}

