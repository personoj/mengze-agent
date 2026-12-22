import {useEffect,useRef,useState} from 'react'
import {BookOpen,Check,CirclePause,FilePenLine,NotebookText,Phone,RefreshCw,RotateCcw} from 'lucide-react'
import {pivot,tryOpen,type Pivot} from '../../shared/dispatch.ts'
import {num,pct,relative,today} from '../../shared/format.ts'
import {minute,minuteDrafts} from '../../shared/hearing.ts'
import {onFile,routeLine} from '../../shared/flows.ts'
import {useDesk,type Panel} from '../store.tsx'
import {Stock,smallMotion} from '../model/Stock.tsx'
import {Type,Prose} from '../Type.tsx'
import {AgentName} from '../strategy/Literature.tsx'
import {Button,Sheet,Empty,Field} from '../ui.tsx'
import {invoke} from './dispatch.ts'
import {materialSound} from '../sounds.tsx'
import './decision-paper.css'

type Ticket=Extract<Panel,{type:'pivot'}>
export function DecisionPaper({panel}:{panel:Ticket|Extract<Panel,{type:'hold'}>}){
 const {b,go}=useDesk()
 const q=b.inquiries.find(q=>q.id===panel.inquiry)
 const p=pivot(b,q,true)
 if(!p)return <Sheet title="项目已有变化" width="small"><Empty title="原来的分界已不适用"><Button onClick={()=>go('cases',q?.id)}>查看新条件</Button></Empty></Sheet>
 return panel.type==='hold'?<Hold p={p}/>:<Amount p={p} initial={panel}/>
}
function Hold({p}:{p:Pivot}){
 const {back,busy,save,toast}=useDesk()
 const {active:t}=p
 const resume=t?.status==='paused'
 const [reason,set]=useState(resume?'已了解可转量仍需核实，先作条件性沟通。':'先问清'+p.buyer+'一年能转多少，再决定是否与'+p.lead+'约谈。')
 async function commit(){
   if(!t||!reason.trim()||busy)return
   const b=await save({type:'pause',action:t.id,resume,reason:reason.trim()})
   if(!b)return
   materialSound.cue('latch')
   back()
   toast(resume?'已恢复约谈安排，待核条件仍保留':'约谈已暂缓，原研判和待核问题都已保留')
 }
 return <Sheet title={(resume?'恢复':'暂缓')+'与'+p.lead+'的约谈'} width="small" className="pause-paper" footer={<>
   <Button kind="quiet" onClick={back}>取消</Button><Button loading={busy} disabled={!reason.trim()||!t} onClick={commit}>{resume?'恢复约谈':'确认暂缓'}</Button>
 </>}>
    <p><Type>{t?.title}　·　{t?relative(t.due):'无安排'}</Type></p>
    <Field name="留给经办人的原因"><textarea value={reason} maxLength={240} rows={3} onChange={e=>set(e.target.value)}/></Field>
    <p className="muted"><Type>只更新行动簿，不会向企业发送消息。</Type></p>
 </Sheet>
}
function Arithmetic({p}:{p:Pivot}){
 const {show}=useDesk()
 const {a,unit,lead}=p
 function see(id?:string){if(id)show({type:'evidence',id})}
 return <div className="reckon">
   <div className="sum-line"><Type>{lead}的约谈条件</Type><BookOpen size={18}/></div>
   <div className="sum-brief">
     <button title="查看年产能来源" onClick={()=>see(a.capacity.refs[0])}><Type>年产 {num(p.cap)} {unit}</Type></button>
     <b>×</b><button title="查看项目方的门槛" onClick={()=>see(a.gate.refs[0])}><Type>{pct(p.rate)}</Type></button>
   </div>
   <div className="sum-row"><span><Type>至少要有</Type></span><strong><Type>{num(p.threshold,3)} {unit}</Type></strong></div>
   <div className="sum-row debit"><span><Type>扣掉{p.othersReady?'已核订单':'其他企业暂计量'}</Type></span><strong><Type>− {num(p.base,3)} {unit}</Type></strong></div>
   <div className="sum-basis">
     {p.rest.map(r=><button key={r.org.id} onClick={()=>see(r.open.refs[0]??r.refs[0])}><span><Type>{r.org.name}</Type></span><Type>{num(r.amount,3)} {unit}</Type></button>)}
   </div>
   <div className="sum-total"><Type>{p.buyer}至少要能转回</Type><b><Type>{num(p.required,3)} {unit}</Type></b></div>
 </div>
}
function Amount({p,initial}:{p:Pivot,initial:Ticket}){
 const desk=useDesk()
 const {b,back,show,go}=desk
 const {unit,row,buyer,lead,a,max,required}=p
 const [value,setValue]=useState(initial.amount!=null?String(initial.amount):initial.mode==='why'?String(required):'')
 const [paper,setPaper]=useState(false)
 const [crossed,pulse]=useState(0)
 const [hint,advise]=useState(initial.hint)
 const [reveal,setReveal]=useState(false)
 const visual=useRef<HTMLDivElement>(null)
 const input=useRef<HTMLInputElement>(null)
 const n=value===''?p.row.amount:Number(value)
 const m=tryOpen(p,n)
 const over=!m.within
 const snap=(x:number)=>Math.round(x*1e6)/1e6
 const result=over?tryOpen(p,row.amount):m
 const isBase=value===''
 const equal=m.diff===0
 const original=initial.mode==='why'&&!reveal
 const evidence=row.gross.refs[0]
 const direction=onFile(b,p.q.sid,p.q)
 const planned=p.active?.status==='paused'
 const change=(next:string,drag=false)=>{
   if((+next>=required)!==m.enough){pulse(k=>k+1);materialSound.cue('latch')}
   else if(!drag&&+next!==n)materialSound.cue('choose')
   setValue(next);setReveal(true);advise('')
 }
 const grab=(x:number)=>change(String(snap(Math.max(0,Math.min(max,x-p.base)))),true)
 useEffect(()=>{
   if(initial.mode==='measure'&&initial.amount==null)input.current?.focus({preventScroll:true})
   if(smallMotion())return
   const reel=visual.current
   if(!reel)return
   const items=reel.querySelectorAll<SVGGElement>('.stock-item')
   const count=Math.min(items.length,Math.ceil((result.total/p.cap)*items.length))
   for(let i=0;i<count;i++){
     items[i].animate([{opacity:0,translate:'0 -13px'},{opacity:1,translate:'0 1px',offset:.8},{opacity:1,translate:'0 0'}],{duration:390,delay:55+21*i,fill:'backwards',easing:'cubic-bezier(.2,.68,.3,1)'})
   }
 },[])
 const head=paper?'给这笔订单补一份依据':original?'为什么是 '+num(required,3)+' '+unit+'？':isBase?'换一个可转量，先算再决定':over?'这个数还需要核对':m.enough?'订单够约谈，落地仍要另核':'按这个数，建议暂缓约谈'
 const next=isBase?'目前按外协上限暂计。':equal?'正好够约谈。':m.enough?'比约谈门槛多 '+num(m.diff,3)+' '+unit+'。':'距约谈门槛还差 '+num(-m.diff,3)+' '+unit+'。'
 const call=()=>invoke(desk,p,{kind:'call'},true)
 if(paper)return <Minute p={p} n={n} close={()=>setPaper(false)}/>
 return <Sheet width="large" title={head} sub={p.q.question+'　·　'+a.s.name} className="decision-paper" footer={<>
   <button className="origin-link" onClick={()=>go('insight')}><BookOpen size={17}/><Type>查看优先任务</Type></button>
   {!planned&&p.active&&!result.enough&&!over&&<Button kind="quiet" icon={<CirclePause size={17}/>} onClick={()=>invoke(desk,p,{kind:'pause'},true)}>暂缓约谈</Button>}
   {(!original||initial.mode==='measure')&&<Button kind="border" onClick={()=>setPaper(true)} disabled={isBase||over||!!hint} icon={<FilePenLine size={18}/>}>用纪要补证</Button>}
   <Button onClick={call} icon={b.demo?<Phone size={18}/>:undefined}>{b.demo?'让梦泽回访'+buyer:'核实'+buyer+'的说法'}</Button>
 </>}>
   <section className="arithmetic">
      <Arithmetic p={p}/>
      <div className="testbench">
        <div className="bench-line"><AgentName office="decision" detail={isBase?'按现有档案':'仅试算 · 档案未改'} size={42}/><div className="bench-rate"><small><Type>订单覆盖率</Type></small><b className={result.enough?'':'short'}><Type>{pct(result.rate,p.rate)}</Type></b></div></div>
        <div ref={visual} className="bench-stock">
          <Stock sector={a.s} capacity={p.cap} volume={result.total} gate={p.rate} fixed={p.base} affected={buyer} hypothetical provisional flash={crossed} onDrag={grab}/>
        </div>
        <div className="bench-input">
          <label htmlFor="buy-plan"><Type>{buyer}可转</Type></label>
          <div><input id="buy-plan" ref={input} aria-label="年可转量试算" type="number" min="0" max={max} step="any" value={value} placeholder={String(row.amount)} onFocus={e=>e.target.select()} onChange={e=>change(e.target.value,true)}/><Type>{unit}</Type></div>
          <button className={n===required?'on':''} onClick={()=>change(String(required))}><Type>刚好够谈</Type></button>
          <button onClick={()=>change('')}><RotateCcw size={14}/><Type>原估</Type></button>
        </div>
        <p className={'bench-summary '+(result.enough&&!over&&!hint?'':'short')} aria-live="polite">
          <Type>{hint||(over?'超出可转范围，请先核对外协总量与指定采购。':num(p.base,3)+' + '+num(n,3)+' = '+num(result.total,3)+' '+unit+'。'+next)}</Type>
        </p>
      </div>
   </section>
   <div className="order-footnote">
     <button onClick={()=>evidence&&show({type:'evidence',id:evidence})}><NotebookText size={18}/><Type>{buyer} · {num(p.gross,3)} {unit}外协</Type></button>
     <span><Type>{planned?'约谈已暂停。':''}要向{buyer}核对，扣除指定采购后，未来一年能转给本地多少。</Type></span>
     {direction&&<button onClick={()=>show({type:'flowInfo',link:direction.link})}><Type>{routeLine(direction.link)}</Type></button>}
   </div>
 </Sheet>
}
function Minute({p,n,close}:{p:Pivot,n:number,close:()=>void}){
 const {b,busy,save,clear,show,toast}=useDesk()
 const {row,a,buyer,unit}=p
 const [date,setDate]=useState(today())
 const [source,sourceSet]=useState('')
 const [quote,edit]=useState('')
 const m=tryOpen(p,n)
 const read=minute(b,p,quote)
 const note=read.kind==='ready'?read.notes.find(n=>n.metric==='open'):undefined
 const conflict=note&&note.value!==n
 const ready=!!source.trim()&&!!quote.trim()&&!!date&&date<=today()&&!!note&&!conflict&&m.within
 async function record(){
   if(busy||!ready)return
   const before=p.q.versions.at(-1)
   const draft=minuteDrafts(b,p,read,source).find(x=>x.metric==='open')
   if(!draft)return
   const next=await save({type:'record',items:[{...draft,date}],reason:'经办人核对纪要后补录可转量'})
   if(!next)return
   clear()
   const newest=next.inquiries.find(v=>v.id===p.q.id)?.versions.at(-1)
   if(before?.id!==newest?.id)show({type:'change',inquiry:p.q.id,prev:before?.id})
   else toast('纪要已存入'+buyer+'的档案，研判条件未变')
 }
 return <Sheet title="核对纪要，补充可转量" sub={buyer+' · 未来 12 个月 · 一方陈述'} className="record-minute" footer={<>
    <Button kind="quiet" onClick={close}>回到试算</Button>
    <Button loading={busy} onClick={record} disabled={!ready} icon={<Check size={17}/>}>确认入库并重算</Button>
 </>}>
   <div className="paper-value"><span><Type>纪要中的可转量</Type><strong><Type>{num(n,3)} {unit}</Type></strong></span><span><Type>入库后覆盖率</Type><strong><Type>{pct(m.rate,p.rate)}</Type></strong></span></div>
   <div className="minute-id"><Field name="纪要名称或编号"><input aria-label="纪要名称" placeholder="填写来源" value={source} maxLength={135} onChange={e=>sourceSet(e.target.value)}/></Field>
   <Field name="纪要日期"><input aria-label="纪要日期" type="date" value={date} max={today()} onChange={e=>setDate(e.target.value)}/></Field></div>
   <Field name="支持这一数量的原话"><textarea aria-label="纪要原文" rows={3} maxLength={460} value={quote} onChange={e=>edit(e.target.value)} placeholder={'例如，未来一年可转回本地 '+num(n,3)+' '+unit+'。请按纪要原文填写。'}/></Field>
   {quote.trim()&&!note&&<p className="warn"><Type>{read.title}。{read.next}</Type></p>}
   {conflict&&<p className="warn"><Type>原话中的可转量是 {String(note.value)} {unit}。请回到试算核对。</Type></p>}
   <p className="minute-tip"><Type>只补充{buyer}的年度可转量，保留外协总量。企业陈述仍需订单佐证。</Type></p>
 </Sheet>
}
