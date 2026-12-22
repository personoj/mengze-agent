import {useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react'
import {ArrowUp,BookOpen,Check,ChevronDown,CirclePause,FilePenLine,FileSearch,FileText,History,MapPin,Network,NotebookPen,Pause,Phone,Quote,RotateCcw,ScanSearch,SlidersHorizontal,SquarePen,Undo2,X} from 'lucide-react'
import {type Hearing,type Minute,minute,minuteDrafts,readsAsHypothesis,reportsQuantity,noteText} from '../../shared/hearing.ts'
import {direct,tryOpen,releaseTrial,designatedOrders} from '../../shared/dispatch.ts'
import {checkRestriction}from'./release.ts'
import {goals,focusGoal} from '../../shared/planning.ts'
import {aligned,city,away,routeLine,sideNotes,series,reading} from '../../shared/flows.ts'
import {num,pct,mmdd,relative,label,unique,displayValue} from '../../shared/format.ts'
import {taskDraft} from '../../shared/plans.ts'
import {useDesk} from '../store.tsx'
import {Button,IconButton,Mark} from '../ui.tsx'
import {Type,Prose} from '../Type.tsx'
import {Stock,shelfVolume,smallMotion} from '../model/Stock.tsx'
import {DecisionPair} from '../model/Tearoff.tsx'
import {AgentName} from '../strategy/Literature.tsx'
import {Emblem,Clip} from '../strategy/Emblems.tsx'
import {MapInlay} from '../strategy/Briefing.tsx'
import {FactReplay} from '../Replay.tsx'
import {materialSound} from '../sounds.tsx'
import {ProductMark} from '../model/ProductMark.tsx'
import {prepareLinks} from '../atlas/snapshot.ts'
import {invoke,takeMinute} from './dispatch.ts'
import {carry} from './carry.ts'
import {asNumber} from '../../shared/extract.ts'
import {useProof} from './flowOfProof.ts'
import {Probe,useProbe} from './Probe.tsx'
import './hearing.css'

type Session={text:string,ref:string,annual:boolean}
type View='work'|'note'
type Gaze='fixed'|'affected'|'held'
const unfinished=new Map<string,{m:Session,view:View,trial?:number}>()
const fresh=():Session=>({text:'',ref:'经办人补充纪要',annual:false})

/** A change is animated only after this inquiry receives a new version.
 * Intermediate quantities are computed from the physical positions on the
 * stock shelf. No "thinking" clock, scripted tool events or waiting screen. */
function useStockChange(h:Hearing){
 const version=useRef(h.latest.id)
 const [reel,seek]=useState({id:h.latest.id,t:1})
 const changed=h.latest.id!==version.current
 useLayoutEffect(()=>{
   if(!changed)return
   version.current=h.latest.id
   if(!h.shift||smallMotion()){seek({id:h.latest.id,t:1});return}
   const delta=Math.abs(h.before-h.p.a.volume)
   const ms=1100+Math.min(1510,delta/h.p.cap*4050)
   let raf=0,start=0
   const draw=(now:number)=>{
     start||=now
     const f=Math.max(0,Math.min((now-start)/ms,1))
     seek({id:h.latest.id,t:f*f*(3-2*f)})
     if(f<1)raf=requestAnimationFrame(draw)
   }
   raf=requestAnimationFrame(draw)
   return()=>cancelAnimationFrame(raf)
 },[h.latest.id])
 return reel.id!==h.latest.id?(h.shift&&!smallMotion()?0:1):reel.t
}
function DocumentCard({h,focus}:{h:Hearing,focus:(k?:Gaze)=>void}){
 const {show}=useDesk()
 const {p,receipt,gate,call}=h
 const f=receipt??gate
 const corrected=f.correction
 const owner=p.row.org.person.split(' · ')[0]
 const quantity=receipt?p.row.amount:p.gross
 const title=receipt?(call?'回访原话':'补充依据'):'走访原文'
 const source=()=>show({type:'evidence',id:f.id})
 const key=receipt?'已确认 · '+(corrected?'经办人校订':f.trust==='verified'?'已核实':'一方陈述'):'外协口径'
 const phrase=f.quote
 const token=[...phrase.matchAll(/[0-9零一二两三四五六七八九十百千万亿点]+(?:[,，.][0-9]+)?/g)].findLast(token=>asNumber(token[0])===quantity)
 const end=token?token.index+token[0].length:0
 return <section className={'archive-cut '+(receipt?'new-evidence':'')} key={f.id} onMouseEnter={()=>focus('affected')} onMouseLeave={()=>focus()}>
    <div className="archive-heading">
       <button onClick={source}><BookOpen size={18}/><Type>{p.buyer} · {title}</Type></button>
       <span><Type>{mmdd(f.date)}</Type></span>
    </div>
    <button className="archive-body" onClick={source}><Quote size={19}/><span>{token?<Prose>{phrase.slice(0,token.index)}<mark>{token[0]}{phrase.startsWith(p.unit,end)?p.unit:''}</mark>{phrase.slice(end+(phrase.startsWith(p.unit,end)?p.unit.length:0))}</Prose>:<Type>{phrase}</Type>}</span></button>
    <div className="archive-author">
      <button onClick={source}><Type>{receipt?'可转 ':'外协 '}{num(quantity,3)} {p.unit}</Type></button>
      <span><Type>{receipt?key:owner+' · '+f.origin}</Type></span>
      {receipt&&<FactReplay f={receipt}/>}
      {!receipt&&<button className="evidence-pass" onClick={source}><Type>原始档案</Type></button>}
    </div>
 </section>
}
function Geography({h}:{h:Hearing}){
 const {go,show}=useDesk()
 const {p,file,target,cityName}=h
 const r=file?.link
 const other=p.a.orgs.filter(o=>o.kind==='招商线索'&&o.place)
 const names=unique(other.map(o=>city(o.place)))
 const comparison=names.length>1
 const title=r?(r.scope==='network'?routeLine(r):cityName+(target?' · '+target.name:'方向')):comparison?names.slice(0,2).join('、')+'，先找谁？':'去哪里找合作方？'
 const next=r?(target?(target.id===p.a.lead?.id?(p.a.verdict==='hold'?'保留'+(target.person?.split(' · ')[0]||target.name)+'的线索，暂缓约谈。':'可先向'+(target.person?.split(' · ')[0]||target.name)+'核对项目条件。'):'备选线索，仍需核对工艺与产能。'):'暂未匹配到同业对象，先查企业与合作意愿。'):
   comparison?'已找到 '+other.length+' 份外地企业档案，核对城际联系。':'从城市联系中查找协作资源。'
 const open=()=>go('flow',p.a.s.id,p.q.id,r?.id??'people')
 return <section className={'hearing-geo '+(r?'pinned':'')}>
   <MapInlay focus={r}/>
   <button className="geo-card" onClick={open}>
      <b><Type>{title}</Type></b>
      <span><Type>{r?(r.scope==='xiaogan'?'孝感市级参照 · ':r.scope==='yunmeng'?'云梦县记录 · ':'城际样本 · ')+reading(r):next}</Type></span>
   </button>
   {r&&<button className="geo-proof" onClick={()=>show({type:'flowInfo',link:r})}><Type>{next}</Type></button>}
   <button className="geo-action" onClick={open}><Network size={18}/><Type>{r?'回看流空间':'流空间分析'}</Type></button>
 </section>
}

function AfterCall({h,edit}:{h:Hearing,edit:()=>void}){
 const {show,go,b}=useDesk()
 const {p,directTrial,crossCheck,justAsked,canRebook}=h
 const {a,q,unit,buyer}=p
 const done=a.verdict==='hold'
 const excess=a.threshold!=null?a.volume-a.threshold:0
 const count=a.slow.length
 const peers=a.slow.filter(w=>w.org.id!==p.row.org.id)
 const summary=crossCheck&&justAsked?buyer+'等了 '+num(justAsked.current)+' 天。'+peers.slice(0,2).map(w=>w.org.name+' '+num(w.current)+' 天').join('、')+'，平均 '+num(a.waitAvg)+' 天。':a.bottleneck?'另有 '+count+' 家企业等'+a.s.process+'，平均 '+num(a.waitAvg)+' 天。':h.problem.sub
 const inspect=()=>go('insight',q.sid,q.id)
 const trial=()=>show({type:'newTask',fields:{...taskDraft(b,a,'pilot',q),adopt:true}})
 const rebook=()=>show({type:'newTask',fields:{...taskDraft(b,a,'meet',q),title:'重新约见'+p.lead,adopt:true}})
 if(!done)return <section className="next-report">
   <AgentName office="decision" detail={canRebook?'条件已恢复，原约谈仍撤回':p.active?.status==='paused'?'原约谈仍暂停':'约谈条件已复核'} size={48}/>
   <h2><Type>{excess>0?'比约谈线多 '+num(excess,3)+' '+unit:'订单刚好达到约谈线'}</Type></h2>
   <p><Type>{canRebook?'新证据足以重新约谈。要为'+p.lead+'另选日期、核实排产计划吗？':h.receipt?.trust==='verified'?buyer+'的数量已有凭证。和'+p.lead+'核对排产及分期投产条件。':buyer+'报的是可转意向。见'+p.lead+'时，先核脱敏订单和排产计划，再谈选址。'}</Type></p>
   <div className="next-actions">{canRebook&&<Button onClick={rebook}>另约时间</Button>}<Button kind={canRebook?'link':'solid'} onClick={()=>show({type:'brief',inquiry:q.id})}>准备会商单</Button>{!canRebook&&<Button kind="link" onClick={edit}>补充纪要</Button>}</div>
 </section>
 return <section className="next-report">
    <AgentName office="strategy" detail={crossCheck?'已对照另外 '+peers.length+' 份企业反馈':'收到重算结果'} size={47}/>
    {count>0&&<div className="next-rack">{a.slow.slice(0,3).map((v,i)=><button key={v.org.id} onClick={()=>v.refs[0]&&show({type:'evidence',id:v.refs[0]})}><ProductMark sector={a.s} size={44} index={Math.max(0,a.local.findIndex(o=>o.id===v.org.id))}/><span><Type>{num(v.current)} 天</Type></span></button>)}</div>}
    <h2><Type>{directTrial?count+' 家都在等'+a.s.process+'，先用本地设备':a.bottleneck?count+' 家企业在等'+a.s.process:h.purpose.title}</Type></h2>
    <p><Type>{directTrial?a.provider?.name+'还有 '+num(a.slots.n)+' 小时可排。先试 '+count+' 批，看能否从 '+num(a.waitAvg)+' 天缩短到 '+num(a.targetAvg)+' 天。':summary}</Type></p>
    <div className="next-actions">
      <Button onClick={inspect}>{count>=2?'查看 '+count+' 家企业的共同难题':'查看本地能力'}</Button>
      {directTrial&&<Button kind="link" onClick={trial}>拟共享试单</Button>}
    </div>
 </section>
}
function ReleaseQuestion({h,amount,change}:{h:Hearing,amount:number,change:(n:number)=>void}){
 const desk=useDesk()
 const {p}=h
 const {a,q,row,unit}=p
 const {shift,short,covered,possible}=designatedOrders(p,amount)
 const verify=checkRestriction(desk,a,q,row,shift,amount,pct(covered.rate,p.rate))
 const balance=num(Math.abs(covered.diff),3)+' '+unit
 const why=covered.diff===0?'刚好达到约谈线。':covered.diff<0?'距约谈线还差 '+balance+'。':'能超过约谈线 '+balance+'。'
 return <section className="request-call authorization-test">
   <AgentName office="info" detail="要先取得客户书面同意" size={47}/>
   <h2><Type>需放开 {num(shift,3)} {unit} 指定采购</Type></h2>
   <p className="request-words"><Type>{why}我会向{p.buyer}核对限制期限、可更换的供应商和书面许可。</Type></p>
   <div className="next-actions">
      <Button onClick={verify.show}>{verify.old?'查看已有核查':'拟一份核查单'}</Button>
      {possible&&short>0&&amount!==p.required?<Button kind="link" onClick={()=>change(p.required)}>算到约谈线</Button>:
       <Button kind="link" onClick={()=>row.bound.fact&&desk.show({type:'evidence',id:row.bound.fact.id})}>核对指定条款</Button>}
   </div>
 </section>
}
function RequestCall({h,openNote,dial,trial,change}:{h:Hearing,openNote:()=>void,dial:()=>void,trial?:number,change:(n:number)=>void}){
 const {p}=h
 const desk=useDesk()
 const {b}=desk
 const pending=trial!=null
 const planned=h.appointment?.status==='paused'
 const who=p.row.org.person.split(' · ')[0]||p.buyer
 const ask=h.purpose.service&&p.a.slow.length>0
 if(trial!=null&&trial>p.max&&p.row.bound.n)return <ReleaseQuestion h={h} amount={trial} change={change}/>
 const letter=pending?'试算没有改变原安排':planned?'约谈已暂停，仍可补证':'接到核查 · 分界 '+num(p.required,3)+' '+p.unit
 return <section className="request-call">
   <AgentName office="info" detail={letter} size={48}/>
   <h2><Type>{pending?'要按这个数更新档案吗？':'向'+p.buyer+'的'+who+'核实'}</Type></h2>
   <p className="request-words"><Type>{pending?'这只是一个条件。给我纪要原文，或者让我回访'+who+'核实。':p.anchor?.question||h.needs.opening}</Type></p>
   {ask&&!pending&&<p className="ask-also"><Type>另有 {p.a.slow.length} 家反映{p.a.s.process}慢，我会一起问交期。</Type></p>}
   <div className="next-actions">
    {pending?<Button icon={<NotebookPen size={17}/>} onClick={openNote}>提供纪要原文</Button>:<Button icon={b.demo?<Phone size={18}/>:<FileText size={18}/>} onClick={dial}>{b.demo?'回访'+p.buyer:'补充可转量'}</Button>}
    {pending?<Button kind="link" onClick={dial}>{b.demo?'改为回访':'补充记录'}</Button>:<Button kind="link" onClick={openNote}>我有新纪要</Button>}
   </div>
 </section>
}

function ReadMinute({h,m,update,read,submit,exit,dial,measure}:{h:Hearing,m:Session,update:(p:Partial<Session>)=>void,read:Minute,submit:()=>void,exit:()=>void,dial:()=>void,measure:(n:number)=>void}){
 const {b,busy,show}=useDesk()
 const {p}=h
 const el=useRef<HTMLTextAreaElement>(null)
 const ready=read.kind==='ready'
 const proof=read.kind==='conflict'&&read.prior
 const unlock=read.needsRelease
 const canTry=read.kind==='ask'&&read.uncertain&&read.value!=null&&tryOpen(p,read.value).within
 useEffect(()=>{if(!m.text)el.current?.focus({preventScroll:true})},[])
 const appendix=read.other?.volume!=null?num(read.other.volume,3)+' '+p.unit+' · '+read.other.period+'口径':''
 return <section className="read-note">
   <div className="note-top">
     <AgentName office="info" detail={'核对'+p.buyer+'的纪要'} size={46}/>
     <IconButton label="收起纪要" onClick={exit}><X size={18}/></IconButton>
   </div>
   <div className="note-form">
     <div><NotebookPen size={17}/><input maxLength={150} aria-label="这份纪要的来源" value={m.ref} onChange={e=>update({ref:e.target.value})}/></div>
     <textarea aria-label="纪要原话" ref={el} value={m.text} onChange={e=>update({text:e.target.value,annual:false})} maxLength={970} rows={4} placeholder={'粘贴关于'+p.buyer+'的原话，或在下方接着补充…'}/>
   </div>
   <div className={'memo-reading '+read.kind} key={read.kind} aria-live="polite">
     <div className="memo-finds">
       {appendix&&<s><Type>{appendix}</Type></s>}
       {!read.hideFigures&&read.notes.map(n=><span key={n.metric}><Type>{read.uncertain&&n.metric==='open'?'待核':label(n.metric,p.a.s)} {typeof n.value==='number'?num(n.value,3):n.value} {['lead','goal'].includes(n.metric)?'天':p.unit}</Type></span>)}
     </div>
     <h2><Type>{read.title}</Type></h2>
     <p><Type>{read.next}</Type></p>
     {!read.isYear&&!read.uncertain&&read.value!=null&&read.kind==='ask'&&<button className="check-year" onClick={()=>update({annual:true})}><Check size={17}/><Type>确认是未来一年可转量</Type></button>}
   </div>
   <div className="next-actions">
     {unlock?<Button onClick={()=>measure(read.value!)}>只试算放开后的结果</Button>:proof?<Button onClick={()=>show({type:'evidence',id:proof.id})} icon={<BookOpen size={17}/>}>对照已核凭证</Button>:canTry?<Button onClick={()=>measure(read.value!)}>先按 {num(read.value!,3)} {p.unit} 试算</Button>:ready?<Button onClick={submit} disabled={!m.ref.trim()} loading={busy} icon={<Check size={17}/>}>确认纪要并重算</Button>:
       <Button onClick={()=>{el.current?.focus();el.current?.setSelectionRange(m.text.length,m.text.length)}} kind="border" icon={<FilePenLine size={17}/>}>{read.kind==='scope'?'补充年度口径':'补充纪要'}</Button>}
     {unlock&&<Button kind="link" onClick={()=>show({type:'evidence',id:unlock.id})}>看指定依据</Button>}
     {!ready&&!proof&&!unlock&&b.demo&&<Button kind="link" onClick={dial}>改由梦泽回访</Button>}
     {(ready||proof)&&<Button kind="link" onClick={exit}>暂不入库</Button>}
   </div>
 </section>
}
function Actions({h,previous}:{h:Hearing,previous:boolean}){
 const {show}=useDesk()
 const {p,appointment}=h
 const {a}=p
 const time=appointment?.due
 const withdrawn=!previous&&appointment?.status==='withdrawn'
 const hold=appointment?.status==='paused'
 const stopped=!!(withdrawn||hold)
 const seal=withdrawn?'已撤回':hold?'已暂停':appointment?.status==='done'?'已完成':h.receipt&&!previous?'保留安排':'待确认'
 const title=appointment?relative(time!)+'约见'+p.lead:h.receipt?a.title:'暂不承诺落地'
 const resources=a.resources
 const ids=resources.flatMap(r=>r.refs)
 const site=()=>show({type:'calculation',proof:{title:'承接条件',value:'电力与厂房均有余量',expression:resources.map(r=>num(r.available.n)+' − '+num(r.need)+' = '+num(r.rest,3)+(r.m==='power'?' kVA':' ㎡')).join('　'),note:'按园区可用量扣除项目需求。用地准入和环保条件需另行核查。',refs:ids}})
 return <DecisionPair title={title} second={h.canRebook?'保留原撤回记录':withdrawn?'未达到 '+pct(p.rate)+' 的约谈线':hold?'等经办人恢复':appointment?.owner+'　·　'+(time?mmdd(time):'本轮研判')} seal={seal}
    warning={stopped} stamp={stopped} when={time} onAgenda={()=>show(appointment?{type:'task',id:appointment.id}:{type:'decision',inquiry:p.q.id})}
    onBasis={site} stable="厂房与电力仍够用" park power={resources[0].rest??undefined} space={resources[1].rest??undefined} kept={ids.length}/>
}
function Floor({h,trial,onTry,note,stow,near}:{h:Hearing,trial?:number,onTry:(n?:number)=>void,note?:Minute,stow:()=>void,near?:Gaze}){
 const desk=useDesk()
 const {show}=desk
 const {p,receipt,before}=h
 const {a,q,unit,base,threshold,cap,rate,row}=p
 const maybe=note?.preview??(trial==null?undefined:tryOpen(p,trial))
 const playing=useStockChange(h)
 const [cells,count]=useState(20)
 const [gaze,watch]=useState<Gaze>()
 const changing=!maybe&&playing<1
 const sample=!!maybe
 const current=maybe?.total??a.volume
 const shown=changing?shelfVolume(before,current,cells,cap,playing):current
 const visible=+(shown*100/cap).toFixed(8)
 const diff=+(shown-threshold).toFixed(6)
 const short=diff<0
 const pending=h.waiting&&!maybe
 const flip=changing&&shown>=threshold&&before>=threshold&&a.volume<threshold
 const adj=!!receipt&&!flip&&!maybe
 const fired=useRef(false)
 useEffect(()=>{
   if(changing&&short&&!fired.current){materialSound.cue('stamp');fired.current=true}
   if(!changing)fired.current=false
 },[short,changing])
 const focus=(k:Gaze)=>{
   const f=k==='held'?row.bound.fact??receipt:k==='affected'?receipt??h.gate:undefined
   if(f){show({type:'evidence',id:f.id});return}
   show({type:'calculation',proof:{title:'其他企业的订单依据',value:num(base,3)+' '+unit,expression:p.rest.map(r=>r.org.name+' '+num(r.amount,3)+' '+unit).join('　＋　'),note:'逐家保留订单范围与核对记录。',refs:p.rest.flatMap(r=>r.refs)}})
 }
 const amount=num(p.required,3)+' '+unit
 const exact=sample&&diff===0
 const restricted=trial!=null&&row.bound.n?{start:base+p.max,end:base+p.gross}:undefined
 const released=trial!=null&&trial>p.max?trial-p.max:0
 const met=sample?(released?'放开后够谈，原安排暂不变':'按这个数，仍够约谈'):h.canRebook?'重新达到约谈线，可以另约时间':receipt&&h.appointment?.status==='paused'?'达到约谈线，等你恢复安排':receipt?.trust==='verified'?'订单达到约谈线，可核对排产条件':receipt?'保留约谈，先核订单凭证':h.appointment?.status==='paused'?'约谈已暂停，可转量还要核':'先保留约谈，外协量不等于可转量'
 const headline=sample?short?(released?'即使放开这部分，仍不够谈':'按这个数，应暂缓约谈'):exact?'正好够到约谈线':met:
   flip||changing&&before<threshold&&a.volume>=threshold&&short?'已换入'+p.buyer+'的新答复':short?'暂缓引进'+a.s.line:met
 const why=()=>invoke(desk,p,{kind:'why'})
 const leading=sample?note?.kind==='ready'?'纪要预览 · 尚未入库':'本次试算 · 档案未改':
   h.waiting?'已核对 '+a.rows.length+' 家本地企业和项目条件':h.call?'已接收回访原话 · 第 '+q.versions.length+' 版':'采用新证据 · 第 '+q.versions.length+' 版'
 const quantity=sample?'试算覆盖率':pending?'暂估覆盖率':changing?'重算覆盖率':'订单覆盖率'
 return <article className={'mandate-math '+(short?'under ':'')+(sample?'assumed':'')}>
   <div className="math-role">
     <AgentName office="decision" detail={leading} size={50}/>
     {sample?<button onClick={stow}><Undo2 size={17}/><Type>回到档案</Type></button>:receipt?<button onClick={()=>show({type:'change',inquiry:q.id})}><History size={17}/><Type>{h.changed&&h.latest.verdict!==h.previous?.verdict?'回看改判':'回看重算'}</Type></button>:
       <button onClick={why}><ScanSearch size={17}/><Type>约谈门槛</Type></button>}
   </div>
   <h2 key={headline}><Type>{headline}</Type></h2>
   <div className="gate-answer">
    {released?<Type>假设客户同意放开 {num(released,3)} {unit}，{p.buyer}才有 {num(trial,3)} {unit} 可转。原记录未改。</Type>:sample?<Type>{note?.kind==='ready'?'按纪要预览':'仅按假设'}，{p.buyer}可转 {num(maybe!.amount,3)} {unit}。约谈安排尚未改变。</Type>:
     h.waiting?<button onClick={why}><Prose>{p.lead}要 <strong>{num(p.threshold,3)} {unit}</strong>。其余企业已{p.othersReady?'核':'计'} {num(base,3)} {unit}，{p.buyer}至少要转 <b>{amount}</b>。</Prose></button>:
     <Type>{p.buyer}表示可转 {num(row.amount,3)} {unit}。{row.bound.n?num(row.bound.n,3)+' '+unit+' 由客户指定供方。':'只把声明可转的部分计入本次研判。'}</Type>}
   </div>
   <div className="commission-scale">
     <div className="stock-status">
       <div><span><Type>{quantity}</Type></span>
       {!pending&&h.shift&&!sample&&<del><Type>{pct(100*h.before/cap,rate)}</Type></del>}
       <strong><Type>{pct(visible,rate)}</Type></strong></div>
       <div><b><Type>{num(shown,3)} {unit}</Type></b><span><Type>年产 {num(cap,3)} {unit}</Type></span></div>
     </div>
     <Stock sector={a.s} capacity={cap} volume={current} fixed={base} original={!sample&&!pending?h.before:current}
       affected={p.buyer} gate={rate} provisional={!!(pending||sample)} hypothetical={sample} restricted={restricted}
       deduction={row.bound.n!=null&&Math.abs(row.bound.n-(before-current))<.00001?'原厂锁定':'扣减'}
       onCells={count} progress={!sample&&!pending?playing:undefined} emphasize={gaze??near} onSource={sample?undefined:focus} onInspect={sample?undefined:watch}
       onDrag={sample&&!note?(v=>onTry(Math.max(0,Math.min(p.gross,Math.round(v-base))))):undefined}/>
     {!pending&&<span className="sum-diff"><Type>{short?'还差 ':diff===0?'达到约谈线':'高出 '}{diff===0?'':num(Math.abs(diff),3)+' '+unit}</Type></span>}
   </div>
   <div className="active-arrangement"><Actions h={h} previous={flip}/></div>
 </article>
}

export function HearingDesk({h}:{h:Hearing}){
 const desk=useDesk()
 const {b,go,show,save,busy,toast,route}=desk
 const {p,task,receipt}=h
 const {a,q,buyer}=p
 const probe=useProbe(h)
 const pendingKey=b.id+'/'+q.id+'/'+h.latest.id
 const cached=unfinished.get(pendingKey)
 const [view,select]=useState<View>(route.focus==='minute'?'note':cached?.view??'work')
 const [m,put]=useState<Session>(()=>{
   const text=route.focus==='minute'?noteText(takeMinute(b.id+'/'+q.id)):''
   return text?{...fresh(),text}:cached?.m??fresh()
 })
 const [draft,type]=useState('')
 const [trial,place]=useState<number|undefined>(route.focus==='minute'?undefined:cached?.trial)
 const [near,focus]=useState<Gaze>()
 const [warn,warnAbout]=useState('')
 const input=useRef<HTMLInputElement>(null)
 const issue=task?.last
 const wantsNote=view==='note'
 const reading=useMemo(()=>minute(b,p,m.text,m.annual),[b,m,p.row.org.id])
 const title=issue?.questionFromUser||(issue&&!task?.outdated?issue.title:q.question)
 const latest=useRef(h.latest.id)
 const objective=goals[issue?.goal??focusGoal(b)]
 const open=()=>show({type:'issueSlip',inquiry:q.id})
 const pause=h.appointment?.status==='paused'
 const resumed=p.active&&a.verdict!=='hold'
 const busyMemo=!!(wantsNote||trial!=null)
 function update(p:Partial<Session>){
    put(old=>({...old,...p}));warnAbout('')
 }
 function stow(){probe.stop();select('work');place(undefined);warnAbout('');materialSound.cue('sheet')}
 function note(text=''){
   if(text)update({text:noteText(text),annual:false})
   place(undefined);select('note');warnAbout('');materialSound.cue('sheet')
 }
 function call(){
   select('work');place(undefined);warnAbout('')
   invoke(desk,p,{kind:'call'})
 }
 function setTrial(n?:number){
   if(n!=null&&!designatedOrders(p,n).within){warnAbout('超出'+buyer+'现有外协范围，请核对总量和指定采购。');return}
   select('work');place(n);warnAbout('');materialSound.cue('choose')
 }
 async function accept(){
   if(busy)return
   const items=minuteDrafts(b,p,reading,m.ref)
   if(!items.length)return
   const next=await save({type:'record',items,reason:'依据'+m.ref.trim()+'补充'+buyer+'的年度可转单量'})
   if(!next)return
   put(fresh());select('work');place(undefined)
   materialSound.cue('confirm')
   if(next.inquiries.find(row=>row.id===q.id)?.versions.at(-1)?.id===h.latest.id)toast('已将纪要归档，原判断仍成立')
 }
 function speak(raw:string){
   const text=raw.trim()
   if(!text||busy)return
   type('')
   probe.stop()
   const release=releaseTrial(b,p,text)
   if(release!=null)return setTrial(release)
   const r=direct(b,p,text)
   const memo=reportsQuantity(text,p)||/纪要|笔记|原话|记录写|发来|补充材料|先别打|先不打|不要打|有一份材料|先别问|不用打|更正|改口|已问过|刚问过|经理说|经理确认|回复说|新记录/.test(text)
   const intentional=readsAsHypothesis(text)
   if(/^(?:撤销|撤回|取消|退出|收起|先不)(?:刚才的?|这次)?(?:预览|试算|纪要|材料|假设)$|回到档案|按原来/.test(text))return stow()
   if(wantsNote&&!intentional&&text.length>1&&(!r||['test','note','clarify'].includes(r.kind))&&!/为什么|怎么计算|哪里来|凭什么|够不够/.test(text)){
      update({text:m.text.trim()?m.text.trim()+'\n'+text:text,annual:false});return
   }
   if(r?.kind==='test'&&(intentional||!memo&&!wantsNote&&!/更正|实际可转|回复|原话|确认为|确实能|企业说|告诉我|明确|经核对|已确认/.test(text)))return setTrial(r.value)
   if(memo||r?.kind==='clarify'||r?.kind==='note'||r?.kind==='test'){
      const capture=/\d|[百千万]|打样.{0,6}天/.test(text)
      note(capture?text:'')
      return
   }
   if(h.canRebook&&/^(?:请|帮我|那就|想)?(?:重新约谈|再约|重新约|另约|换个时间|重约)/.test(text)&&!/[?？]/.test(text))return show({type:'newTask',fields:{...taskDraft(b,a,'meet',q),title:'重新约见'+p.lead,adopt:true}})
   if(r?.kind==='origin'){void probe.ask(text);return}
   if(r?.kind==='call'){call();return}
   if(r&&r.kind!=='detail'){
      if(r.kind==='why'&&h.receipt&&h.previous)return show({type:'change',inquiry:q.id})
      invoke(desk,p,r);return
   }
   if(/共同问题|另外两家|三家企业|看试单|共享打样/.test(text)&&h.crossCheck&&!/为何|为什么|能否|多少/.test(text))return go('insight',q.sid,q.id)
   if(/为什么改判|为什么不招|为何撤回|变化在哪|为什么要暂缓/.test(text)&&h.receipt)return show({type:'change',inquiry:q.id})
   void probe.ask(text)
 }
 useEffect(()=>{
   if(h.latest.id!==latest.current)return
   if(wantsNote||m.text||trial!=null){
     unfinished.set(pendingKey,{view,m,trial})
     while(unfinished.size>6)unfinished.delete(unfinished.keys().next().value!)
   }else unfinished.delete(pendingKey)
 },[m,view,trial,pendingKey])
 useEffect(()=>{
   if(latest.current!==h.latest.id){
     unfinished.delete(b.id+'/'+q.id+'/'+latest.current)
     latest.current=h.latest.id
     put(fresh());select('work');place(undefined);warnAbout('')
   }
   if(h.crossCheck)prepareLinks(a)
 },[h.latest.id])
 useEffect(()=>{
   function key(e:KeyboardEvent){
     if(document.querySelector('[role="dialog"]')||document.querySelector('input:focus,textarea:focus,select:focus'))return
     if(e.key==='/'){e.preventDefault();input.current?.focus()}
     if(e.key==='Escape'){probe.stop();select('work');place(undefined);warnAbout('')}
   }
   document.addEventListener('keydown',key)
   return()=>document.removeEventListener('keydown',key)
 },[])
 const hint=wantsNote?reading.kind==='scope'?'补充一句，未来一年可转多少？':'接着补充原话或纠正刚才的数量…':trial!=null?'换个数再算，或告诉我纪要是怎么写的…':receipt?'追问这次改变、改一个条件，或安排接下来的行动…':'说一句新的条件，例如“先别打，我有新纪要”'
 const board=useProof(h,!probe.check&&!busyMemo)
 return <div className={'wrap mission-book '+(wantsNote?'editing ':'')+(receipt?'answered ':'')+(h.file?'chosen-location':'')}>
   <header className="mission-head">
     <div className="commission-title"><h1><Type>{title}</Type></h1></div>
     <button className="commission-origin" onClick={()=>go('insight')}><Emblem office="strategy" size={33}/><Type>{task?.outdated?'此前目标':objective.label}</Type></button>
     {issue&&<button onClick={open}><FileText size={18}/><Type>交办单</Type></button>}
     <button onClick={()=>go('cases',q.id,'base','record')}><History size={19}/><Type>项目档案</Type></button>
   </header>
   <section className="hearing-grid" ref={board}>
     <div className="case-board">
       <Floor h={h} near={near} trial={trial} onTry={setTrial} note={wantsNote?reading:undefined} stow={stow}/>
       <Geography h={h}/>
     </div>
     <aside className="case-receiver">
       {probe.check?<Probe check={probe.check} h={h} done={probe.stop} retry={()=>void probe.ask(probe.check!.question)}/>:wantsNote?<ReadMinute h={h} m={m} read={reading} update={update} submit={accept} exit={stow} dial={call} measure={setTrial}/>:<>
         <DocumentCard focus={focus} h={h}/>
         {receipt&&trial==null?<AfterCall h={h} edit={()=>note()}/>:<RequestCall h={h} trial={trial} change={setTrial} dial={call} openNote={()=>note()}/>}
       </>}
     </aside>
   </section>
   <form className="hearing-input" onSubmit={e=>{e.preventDefault();speak(draft)}}>
     <Mark size={31}/>
     <div className="at-hand"><input ref={input} value={draft} onChange={e=>{type(e.target.value);warnAbout('')}} aria-label="接着委托或插话" autoComplete="off" maxLength={600}/>{!draft&&<span><Type>{hint}</Type></span>}</div>
     {!!warn&&<span className="hearing-warn"><Type>{warn}</Type></span>}
     {!draft&&busyMemo&&<button type="button" className="desk-action" onClick={stow}><Undo2 size={17}/><Type>返回原研判</Type></button>}
     {!draft&&!busyMemo&&<div className="line-actions">
       {h.waiting&&<button type="button" onClick={()=>invoke(desk,p,{kind:'why'})}><Type>为什么是 {num(p.required,3)} {p.unit}？</Type></button>}
       {receipt&&<button type="button" onClick={()=>note()}><SquarePen size={16}/><Type>补充纪要</Type></button>}
       {resumed?<button type="button" onClick={()=>invoke(desk,p,{kind:pause?'resume':'pause'})}><CirclePause size={17}/><Type>{pause?'恢复约谈':'暂缓约谈'}</Type></button>:
         <button type="button" onClick={()=>show({type:'decision',inquiry:q.id})}><Check size={18}/><Type>采纳或调整</Type></button>}
     </div>}
     <IconButton label="发出指令" type="submit" disabled={!draft.trim()||busy}><ArrowUp size={21}/></IconButton>
   </form>
 </div>
}
