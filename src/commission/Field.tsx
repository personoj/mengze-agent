import {useState,useRef,useEffect,useMemo,useLayoutEffect,lazy,Suspense}from'react'
import {BookOpen,FileText,ArrowUp,CalendarDays,Headphones,FileCheck2,MapPin,AudioLines,Phone,ShieldCheck,Search,ChevronDown,FileSearch,Undo2,Check,ClipboardCheck,PencilLine,Clock4}from'lucide-react'
import {useDesk}from'../store.tsx'
import {LocalNetwork}from'./LocalNetwork.tsx'
import {GoalChange}from'./PrioritySwitch.tsx'
import {PostTrial,Assignment}from'./Outcome.tsx'
import {Type,Prose}from'../Type.tsx'
import {Button,Mark}from'../ui.tsx'
import {num,pct,mmdd,label,relative,displayValue}from'../../shared/format.ts'
import {focusGoal,goals}from'../../shared/planning.ts'
import {diagnose}from'../../shared/analysis.ts'
import {council}from'../../shared/council.ts'
import {Stock,shelfVolume,smallMotion}from'../model/Stock.tsx'
import {ProductMark}from'../model/ProductMark.tsx'
import {DeskDate,Stamp,ParkModel}from'../model/Tearoff.tsx'
import {Emblem,Clip}from'../strategy/Emblems.tsx'
import {FactReplay,Replay}from'../Replay.tsx'
import {materialSound}from'../sounds.tsx'
import type {Hearing,Minute}from'../../shared/hearing.ts'
import type {Sheet}from'./record.ts'
import {interviewLedger,asNumber}from'../../shared/extract.ts'
import {tryOpen}from'../../shared/dispatch.ts'
import type {Fact}from'../../shared/types.ts'

const MapWork=lazy(()=>import('./WorkMap.tsx'))

/** The current decision should quote the sentence that supports the new value.
 * The full attachment and earlier (e.g. monthly) numbers stay in the source. */
function evidenceLine(f:Fact|undefined,raw:string,amount?:number){
 const excerpt=raw.trim()
 if(!excerpt||f?.interview||amount==null)return excerpt
 const lines=excerpt.split(/\r?\n+/).map(v=>v.trim()).filter(Boolean)
 const numeric=(s:string)=>[...s.matchAll(/[0-9零一二两三四五六七八九十百千万亿点]+(?:[,，.][0-9]+)?/g)].some(m=>asNumber(m[0])===amount)
 const exact=lines.findLast(line=>numeric(line)&&/(转|本地|自主|给|能放|能接)/.test(line)&&!/单月|月报|上月|上个月|上季度/.test(line))??lines.findLast(numeric)
 if(!exact)return excerpt
 if(exact.length<78)return exact
 const sentences=exact.match(/[^。！？；]+[。！？；]?/g)??[exact]
 return sentences.findLast(numeric)??exact
}
export function Underline({children,noun,amount}:{children:string,noun?:boolean,amount?:number}){
 const s=children
 const token=noun?s.match(/外协|委外/):[...s.matchAll(/[0-9零一二两三四五六七八九十百千万亿点]+(?:[,，.][0-9]+)?\s*(?:吨|件|天|批|箱|套)?/g)].findLast(t=>asNumber(t[0].trim().replace(/(?:吨|件|天|批|箱|套)$/,''))===amount)
 if(!token)return <Type>{s}</Type>
 return <Prose>{s.slice(0,token.index)}<mark>{token[0]}</mark>{s.slice(token.index!+token[0].length)}</Prose>
}

export function Project({h}:{h:Hearing}){
 const {show}=useDesk()
 const {p}=h,{a}=p
 const lookup=(f?:Fact)=>f&&show({type:'evidence',id:f.id})
 return <div className="m-project paper-pile">
  <div className="w-document-heading"><BookOpen size={21}/><Type>项目档案</Type><span><Type>{a.lead?.place}</Type></span></div>
  <h2><Type>{p.lead} · {a.s.line}</Type></h2>
  <div className="m-project-diagram"><ParkModel power={a.resources[0]?.rest??undefined} space={a.resources[1]?.rest??undefined}/></div>
  <div className="project-demands"><button onClick={()=>lookup(a.capacity.fact)}><Type>设计年产能</Type><strong><Type>{num(p.cap)} {p.unit}</Type></strong></button>
    <button onClick={()=>lookup(a.gate.fact)}><Type>本地订单至少覆盖</Type><strong><Type>{pct(p.rate)}</Type></strong></button>
    <div><Type>需落实订单</Type><strong><Type>{num(p.threshold)} {p.unit}</Type></strong></div>
  </div>
 </div>
}
export function SourcePage({h,refId,full=false}:{h:Hearing,refId?:string,full?:boolean}){
 const {b,show}=useDesk()
 const f=b.facts.find(x=>x.id===refId)??h.gate
 const {p}=h
 return <div className={'source-page '+(full?'paper-pile':'')} data-archive={f.id}>
  <div className="w-document-heading"><BookOpen size={20}/><button onClick={()=>show({type:'evidence',id:f.id})}><Type>{p.buyer} · {f.interview?'回访原话':f.origin==='资料摘录'?'纪要原文':'走访原文'}</Type></button><span><Type>{mmdd(f.date)}</Type></span></div>
  <button className="w-original" onClick={()=>show({type:'evidence',id:f.id})}>
    <Underline noun={f.metric==='gross'} amount={typeof f.value==='number'?f.value:undefined}>{f.quote}</Underline>
  </button>
  {full&&<div className="w-signed"><Type>{f.source}　·　{f.scope}</Type>{f.interview&&<FactReplay f={f}/>}</div>}
 </div>
}

/** The archive and the order calculation arrive as a batch. They stay in
 * this one composition. Only the camera/focus changes, never a tool status. */
type FocusPhase='total'|'excerpt'|'exclude'|'reach'|'held'
type Motion={focus:(phase:FocusPhase)=>void,freeze:boolean}
function OrderFile({h,s,active,tryValue,motion}:{h:Hearing,s:Sheet,active:boolean,tryValue:(n:number)=>void,motion:Motion}){
 const {p}=h,{a}=p
 const {show}=useDesk()
 const hold=s.object==='hold',trial=s.object==='trial',basis=s.object==='threshold'||hold
 const initial=s.object==='finding'
 const sample=trial||basis
 const final=initial?p.required:sample?s.amount??p.required:p.gross
 const [lens,setLens]=useState<{phase:FocusPhase,n:number}>(()=>initial&&active&&!smallMotion()?{phase:'total',n:0}:{phase:'held',n:p.base+final})
 const [skip,setSkip]=useState(!initial||!active||smallMotion())
 const [cells,resize]=useState(20)
 const pause=useRef(false)
 pause.current=motion.freeze
 const notify=useRef(motion.focus)
 notify.current=motion.focus
 useLayoutEffect(()=>{
   if(skip||!initial||!active){
    setLens({phase:'held',n:p.base+final})
    if(active&&initial)notify.current('held')
    return
   }
   // A single reversible visual demonstration of three actual counterfactuals.
   // No network call, agent status, stored value or action is advanced by time.
   const top=tryOpen(p,p.gross).total
   const stripped=tryOpen(p,0).total
   const target=tryOpen(p,p.required).total
   const roll=p.cap/cells
   const move=(n:number)=>Math.max(650,Math.min(2150,320+Math.abs(n)/roll*122))
   const a=move(top),b=a+1340,c=b+2680,d=c+move(top-stripped),e=d+1490,f=e+move(target-stripped)
   let frame=0,previous=0,elapsed=0,seen:FocusPhase|undefined
   const between=(start:number,end:number,left:number,right:number)=>{
    const u=Math.max(0,Math.min(1,(elapsed-left)/(right-left)))
    return shelfVolume(start,end,cells,p.cap,u*u*(3-2*u))
   }
   const render=(t:number)=>{
      if(previous&& !pause.current&&!document.hidden)elapsed+=Math.min(75,Math.max(0,t-previous))
      previous=t
      const phase:FocusPhase=elapsed<b?'total':elapsed<c?'excerpt':elapsed<e?'exclude':elapsed<f?'reach':'held'
      const n=elapsed<a?between(0,top,0,a):elapsed<c?top:elapsed<d?between(top,stripped,c,d):elapsed<e?stripped:between(stripped,target,e,f)
      if(phase!==seen){seen=phase;notify.current(phase)}
      setLens(prior=>prior.n===n&&prior.phase===phase?prior:{n,phase})
      if(elapsed<f)frame=requestAnimationFrame(render)
   }
   frame=requestAnimationFrame(render)
   return()=>cancelAnimationFrame(frame)
 },[s.id,initial,skip,active,cells,p.cap,p.required,p.base,p.gross])
 const animated=initial&&!skip&&active
 const at=animated?Math.max(0,lens.n-p.base):final
 const m=tryOpen(p,at)
 const shown=animated?lens.n:m.total
 const phase=animated?lens.phase:'held'
 const inspect=(key:string)=>key==='fixed'?show({type:'calculation',proof:{title:'其他企业的可转订单',value:num(p.base)+' '+p.unit,expression:p.rest.map(x=>x.org.name+' '+num(x.amount)+' '+p.unit).join('　＋　'),note:'查验的材料与来源随订单保留。',refs:p.rest.flatMap(x=>x.refs)}}):show({type:'evidence',id:!initial&&h.receipt?h.receipt.id:h.gate.id})
 const amount=p.required
 const locked=trial&&p.row.bound.n?{start:p.base+p.max,end:p.base+p.gross}:undefined
 const shift=at>p.max&&trial?at-p.max:0
 const distinct=amount>0&&amount<=p.gross
 return <div data-lens={phase} className={'order-world '+(animated?'autofocus ':'')+(sample?'what-if ':'')+(shown>=p.threshold?'above':'below')} onPointerDown={()=>setSkip(true)}>
  <div className="order-context">
    {initial?<><div className="order-slip-tray" aria-hidden={phase!=='total'}>
      {[...p.rest,p.row].map((r,index,orders)=>{
        const begin=orders.slice(0,index).reduce((n,x)=>n+(x.org===p.row.org?p.gross:x.amount),0)
        const focus=r.org.id===p.row.org.id
        const doc=focus?h.gate:r.open.fact
        return <button className={'order-slip '+(focus?'questionable ':'')+(shown>begin?'issued':'')} key={r.org.id} tabIndex={phase==='total'?0:-1} onClick={()=>doc&&show({type:'evidence',id:doc.id})}>
          <span><Type>{r.org.name}</Type></span>
          <strong><Type>{num(focus?p.gross:r.amount)} {p.unit}</Type></strong>
          <em><Type>{focus?'外协总量':r.isVerified?'订单已核':'企业陈述'}</Type></em>
        </button>
      })}
    </div><SourcePage h={h} refId={s.ref}/></>:trial?<div className="w-test-label">
       <span><Type>只作试算　·　原安排未改</Type></span>
       <div className="w-try"><Type>{p.buyer}可转</Type><input type="number" aria-label="试算可转量" min={0} max={p.gross} value={at} onChange={e=>tryValue(+e.target.value)}/><Type>{p.unit}</Type></div>
       {!!shift&&<p><Type>其中 {num(shift)} {p.unit} 需先解除客户指定。</Type></p>}
    </div>:<div className="w-test-label"><span><Type>{hold?'暂不联系 · 不把未核数量算进来':'项目方的约谈条件'}</Type></span><h2><Type>{hold?'只按其余 '+p.rest.length+' 家已核订单计':'年产 '+num(p.cap)+' '+p.unit+'，本地订单至少覆盖 '+pct(p.rate)}</Type></h2></div>}
  </div>
  <div className="measure-scene">
    <div className="w-balance">
      {initial?<><span><Type>{phase==='total'||phase==='excerpt'?'先按外协上限暂计':phase==='exclude'?'暂时移开'+p.buyer:'补到约谈线'}</Type></span><strong><Type>{pct(shown*100/p.cap,p.rate)}</Type></strong></>:<><span><Type>{hold?'已核订单覆盖率':'试算覆盖率'}</Type></span><strong><Type>{pct(m.rate,p.rate)}</Type></strong></>}
      <span className="w-volume"><Type>{num(shown,3)} / {num(p.cap,3)} {p.unit}</Type></span>
    </div>
    <div className="stock-hero">
      <Stock sector={a.s} capacity={p.cap} fixed={p.base} volume={shown} gate={p.rate} affected={p.buyer} onCells={resize} emphasize={phase==='excerpt'?'affected':undefined}
        provisional hypothetical={sample} onSource={trial?undefined:inspect} restricted={locked}
        onDrag={trial?x=>tryValue(Math.max(0,Math.min(p.gross,Math.round(x-p.base)))):undefined}/>
      {initial&&distinct&&(phase==='reach'||phase==='held')&&<span className="w-brace" style={{left:(1.22+97.56*p.base/p.cap)+'%',width:(97.56*amount/p.cap)+'%'}}/>}
    </div>
    <div className="w-eq">
     {trial||hold?<><span><Type>{num(p.base)} ＋ {num(at)} ＝ {num(m.total)} {p.unit}</Type></span>
        <strong><Type>{!m.diff?'刚好达到约谈线':(m.enough?'高出 ':'还差 ')+num(Math.abs(m.diff),3)+' '+p.unit}</Type></strong></>:
      <><button onClick={()=>a.gate.fact&&show({type:'evidence',id:a.gate.fact.id})}><span>约谈底线</span><b><Type>{num(p.cap)} × {pct(p.rate)}</Type></b></button>
       <i>−</i><button onClick={()=>inspect('fixed')}><span><Type>其余 {p.rest.length} 家已{p.othersReady?'核':'计'}</Type></span><b><Type>{num(p.base,3)}</Type></b></button><i>＝</i>
       <button className="minimum" onClick={()=>inspect('affected')}><span><Type>{p.buyer}至少可转</Type></span><b><Type>{num(p.required,3)} {p.unit}</Type></b></button></>}
    </div>
  </div>
 </div>
}

function Transcribed({h,s,reading,source,setSource,onEdit}:{h:Hearing,s:Sheet,reading?:Minute,source:string,setSource:(v:string)=>void,onEdit:()=>void}){
 const {p}=h
 const audio=s.voice,lines=audio?.lines
 const notes=lines?interviewLedger(lines,p.a.s).notes:reading?.hideFigures?[]:reading?.notes??[]
 const original=s.quoted||''
 const old=reading?.other
 const verifying=!!lines||reading?.kind==='ready'
 const open=notes.find(x=>x.metric==='open')
 const known=typeof open?.value==='number'?open.value:undefined
 return <div className={'w-transcript paper-pile '+(verifying?'reviewing':'pending')}>
   <div className="w-document-heading">{audio?<AudioLines size={22}/>:<FileText size={22}/>}<Type>{p.buyer} · {audio?'模拟回访':'补充纪要'}</Type><span>{verifying?'等你核对':'待补原话'}</span></div>
   {audio?<div className="spoken-from">{lines!.filter(l=>l.speaker==='company'&&!l.cut).map(l=><div key={l.id}>
    <div className="mini-replay"><Type>{p.row.org.person.split(' · ')[0]}</Type><Replay line={l} compact/></div>
    <p><Underline amount={known}>{l.text}</Underline></p>
   </div>)}</div>:<>
    <div className="w-signed"><PencilLine size={17}/><input aria-label="纪要来源" maxLength={135} value={source} onChange={e=>setSource(e.target.value)}/></div>
    {original?<button className="w-original editable-source" onClick={onEdit}><Underline amount={known}>{original}</Underline><PencilLine size={16}/></button>:
    <button className="w-blank" onClick={onEdit}><span>周经理的原话</span><span className="w-caret"/></button>}
   </>}
   {old&&<div className="rejected-value"><s><Type>{old.period} {num(old.volume)} {p.unit}</Type></s><span>不计入年订单</span></div>}
   {notes.length?<div className="w-extracts">
    {notes.map(n=><div key={n.metric} data-field={n.metric}><span><Type>{label(n.metric,p.a.s)}</Type></span><b><Type>{displayValue(n,p.a.s)}</Type></b></div>)}
   </div>:<div className="prior-fact"><span>上次走访</span><strong><Type>{num(p.gross,3)} {p.unit} 外协</Type></strong><span>可转量待核</span></div>}
   {verifying&&<div className="note-bottom"><span><Type>{audio?'保留录音与原话':'保留原文与来源'}</Type></span><b>按企业陈述入库</b></div>}
 </div>
}
function Changed({h,s,active,settled}:{h:Hearing,s:Sheet,active:boolean,settled:(key:string)=>void}){
 const {b,show}=useDesk()
 const {p}=h,{a}=p
 const prior=s.old??h.before
 const current=p.base+(s.amount??p.row.amount)
 const f=b.facts.find(x=>x.id===s.ref)??h.receipt
 const [cells,resize]=useState(20)
 const [t,progress]=useState(!active||prior===current||smallMotion()?1:0)
 useLayoutEffect(()=>{
  if(!active||prior===current||smallMotion()){progress(1);return}
  let frame=0,begin=0
  const duration=1400+Math.min(1510,Math.abs(prior-current)/p.cap*4650)
  function run(time:number){
    begin||=time
    const r=Math.max(0,Math.min(1,(time-begin)/duration))
    progress(r*r*(3-2*r))
    if(r<1)frame=requestAnimationFrame(run)
  }
  frame=requestAnimationFrame(run)
  return()=>cancelAnimationFrame(frame)
 },[s.id,active])
 const balance=useRef<HTMLDivElement>(null)
 const resume=useRef(settled)
 resume.current=settled
 const completed=t===1
 useLayoutEffect(()=>{
    if(!completed||!active||!s.relay)return
    const fields=Array.from(balance.current?.children??[])
    if(!fields.length||smallMotion()){resume.current(s.id);return}
    // Let both retained constraints unfold on the same order sheet. No new
    // tool is reported until the separate park lookup actually runs.
    const motion=fields.map((el,i)=>el.animate([
      {opacity:0,transform:'translateY(-7px)',clipPath:'inset(0 100% 0 0)'},
      {opacity:1,transform:'translateY(0)',clipPath:'inset(0 0 0 0)',offset:.52},
      {opacity:1,transform:'translateY(0)',clipPath:'inset(0 0 0 0)',backgroundColor:'#ebf4e980'},
    ],{duration:1720,delay:550*i,fill:'both',easing:'cubic-bezier(.34,.08,.12,1)'}))
    let cancelled=false
    Promise.all(motion.map(m=>m.finished)).then(()=>{if(!cancelled)resume.current(s.id)},()=>{})
    return()=>{cancelled=true;motion.forEach(m=>m.cancel())}
 },[s.id,completed,active,s.relay])
 const shown=shelfVolume(prior,current,cells,p.cap,t)
 const removed=shown<p.threshold
 const changed=removed&&h.appointment?.status==='withdrawn'
 const hit=useRef(false)
 useEffect(()=>{if(active&&changed&&!hit.current&&t<1){hit.current=true;materialSound.cue('stamp')}},[changed])
 const previous=prior*100/p.cap
 return <div className={'w-revised '+(removed?'lost':'fits')}>
  <div className="w-afterquote">
   <div className="w-document-heading"><span className="from"><Type>{p.buyer} · {f?.interview?'回访原话':'补充纪要'}</Type></span>{f?.interview&&<FactReplay f={f}/>}</div>
   <button onClick={()=>f&&show({type:'evidence',id:f.id})}><Underline amount={s.amount}>{evidenceLine(f,s.quoted??f?.quote??'',s.amount)}</Underline></button>
  </div>
  <div className="w-result-top"><span>订单覆盖率</span><del><Type>{pct(previous,p.rate)}</Type></del>
   <strong><Type>{pct(shown*100/p.cap,p.rate)}</Type></strong>
   <b><Type>{removed?'还差 '+num(p.threshold-shown,3)+' '+p.unit:num(shown,3)+' / '+num(p.cap)+' '+p.unit}</Type></b>
  </div>
  <Stock sector={a.s} capacity={p.cap} volume={current} original={prior} fixed={p.base} gate={p.rate} affected={p.buyer} onCells={resize} progress={t}
   deduction={p.row.bound.n===prior-current?'原厂锁定':'扣减'} onSource={k=>{const value=k==='held'?p.row.bound.fact:k==='fixed'?p.rest[0]?.open.fact:f;if(value)show({type:'evidence',id:value.id})}}/>
  <button className={'w-appointment '+(changed?'withdrawn':'')} onClick={()=>h.appointment&&show({type:'task',id:h.appointment.id})}>
   {h.appointment?<DeskDate date={h.appointment.due}/>:<CalendarDays size={36}/>}
   <span><Type>{(h.appointment?relative(h.appointment.due):'原定')+'约见'+p.lead}</Type><small><Type>{p.a.s.line}　·　{h.appointment?.owner??b.owner}</Type></small></span>
   {changed?<Stamp word="已撤回"/>:<em><Type>{h.appointment?.status==='paused'?'暂缓':h.canRebook?'可另约时间':t<1?'正在重算':'保留约谈'}</Type></em>}
  </button>
  <div ref={balance} className={'w-balance-proof '+(completed?'settled':'')}>
   {a.resources.map(r=><button key={r.m} onClick={()=>r.refs[0]&&show({type:'evidence',id:r.refs[0]})} disabled={!completed||!r.refs.length}>
     <Type>{r.m==='power'?'园区电力':'现有厂房'}</Type>
     <b><Type>{r.rest==null?'待补证':(r.rest<0?'缺 ':'余 ')+num(Math.abs(r.rest))+(r.m==='power'?' kVA':' ㎡')}</Type></b>
   </button>)}
  </div>
 </div>
}

function Priority({h}:{h:Hearing}){
 const {b,show}=useDesk()
 const {p,purpose}=h,{a}=p
 const policy=purpose.policy[0]
 const d=diagnose(a)
 return <div className="w-policy">
   <button className="policy-leaf paper-pile" onClick={()=>policy&&show({type:'literature',id:policy.id})}>
    <div className="w-document-heading"><BookOpen size={20}/><Type>{policy?.issuer??b.area}</Type><span>规划原文</span></div>
    <h2><Type>{policy?.title??a.s.name}</Type></h2>
    <p><Type>{policy?.quote??purpose.guard}</Type></p>
   </button>
   <button className="w-constraint" onClick={()=>show({type:'plan',sid:a.s.id})}>
    <div><Type>县域初判</Type><b><Type>{a.study.kind}</Type></b></div>
    <div><Type>产业产值变动</Type><b><Type>{pct(d.growth)}</Type></b></div>
    <div><Type>本地配套率</Type><b><Type>{pct(d.shareBefore.n)} {d.diff==null?'至':d.diff<0?'降至':d.diff===0?'持平':'升至'} {pct(d.share.n)}</Type></b></div>
   </button>
 </div>
}
function Common({h}:{h:Hearing}){
 const {p}=h,{a}=p
 const {b,show}=useDesk()
 const rows=a.slow
 const max=Math.max(1,...rows.map(r=>r.current))
 const result=a.result?.outcome?.deliveries
 const order=council(b).order
 const first=b.sectors.find(x=>x.id===order[0])
 return <div className="w-peers">
   <div className="w-document-heading"><Emblem office="strategy" size={34}/><Type>{result?'试单回单 · '+a.provider?.name:'企业走访 · '+a.s.process+'交期'}</Type></div>
   <h2><Type>{result?'下一件，先办'+first?.name:rows.length+' 家企业，平均等 '+num(a.waitAvg)+' 天'}</Type></h2>
   {rows.map((r)=>{
    const delivered=result?.find(x=>x.org===r.org.id)
    return <button key={r.org.id} className="time-slice" onClick={()=>delivered&&a.result?show({type:'task',id:a.result.id}):show({type:'evidence',id:r.refs[0]})}>
      <ProductMark sector={a.s} size={55} index={Math.max(0,a.local.findIndex(o=>o.id===r.org.id))}/>
      <strong><Type>{r.org.name}</Type></strong>
      <div className="days-line"><i style={{width:(r.current/max*100)+'%'}}/><b style={{width:((delivered?.days??r.target)/max*100)+'%'}}/></div><span><Type>{delivered?delivered.days:r.current} 天</Type></span>
    </button>
   })}
   <div className="service-note"><Type>{result?'原交期均值 '+num(a.waitAvg)+' 天，试单平均 '+num(a.result?.outcome?.days)+' 天':(a.provider?.name??'服务方')+'　可排 '+num(a.slots.n)+' 小时，首轮需 '+num(a.trialHours)+' 小时'}</Type></div>
 </div>
}
export function Field({h,s,active,reading,source,setSource,onEdit,tryValue,motion,settled}:{settled:(id:string)=>void,motion:Motion,h:Hearing,s:Sheet,active:boolean,reading?:Minute,source:string,setSource:(s:string)=>void,onEdit:()=>void,tryValue:(n:number)=>void}){
 if(s.object==='quote')return <SourcePage h={h} refId={s.ref} full/>
 if(s.object==='map')return <Suspense fallback={<div className="chart-opening"/>}><MapWork h={h} id={s.location} family={s.resource} renderKey={s.id} settled={settled}/></Suspense>
 if(s.object==='note'||s.object==='ready'||s.object==='review'||s.object==='call'&&s.voice)return <Transcribed h={h} s={s} reading={reading} source={source} setSource={setSource} onEdit={onEdit}/>
 if(s.object==='verdict')return <Changed s={s} h={h} active={active} settled={settled}/>
 if(s.object==='project'||s.object==='pause')return <Project h={h}/>
 if(s.object==='goal')return <GoalChange s={s}/>
 if(s.object==='policy')return <Priority h={h}/>
 if(s.object==='park')return <LocalNetwork h={h} entity={s.cite}/>
 if(s.object==='done')return <PostTrial h={h}/>
 if(s.object==='assigned')return <Assignment s={s}/>
 if(s.object==='pilot'||s.object==='returns'||s.object==='press')return <Common h={h}/>
 return <OrderFile h={h} s={s} active={active} tryValue={tryValue} motion={motion}/>
}
