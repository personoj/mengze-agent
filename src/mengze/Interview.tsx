
import { Fragment, memo, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { AlertCircle, ArrowDown, ArrowUp, ChevronDown, ClipboardCheck, Headphones, Mic, MicOff, PhoneOff, RotateCcw, Square, Volume2, VolumeX, X } from 'lucide-react'
import { CallSession, initial } from '../audio.ts'
import type { CallState } from '../audio.ts'
import { VoiceLake } from '../model/VoiceLake.tsx'
import { priorNote } from '../memory/Brief.tsx'
import { JournalBook } from '../memory/Papers.tsx'
import { Material,url } from '../memory/materials.tsx'
import { Emblem } from '../strategy/Emblems.tsx'
import { Prose,Type } from '../Type.tsx'
import { anchors } from '../../shared/anchors.ts'
import { interviewLedger,takeNotes } from '../../shared/extract.ts'
import { displayValue,expired,isText,label,mmdd,num,recordKind } from '../../shared/format.ts'
import { survey } from '../../shared/survey.ts'
import { assess } from '../../shared/analysis.ts'
import type { Dialogue,Industry,Metric,Organization } from '../../shared/types.ts'
import { useDesk } from './desk.ts'
import { dataFor,estimate } from './evidence.ts'
import type { Evidence,OpenCall } from './types.ts'
import style from '../call.css?inline'
import controls from './interview.css?inline'

// The old call sheet shares its scenery and artwork with the original entry.
// Mount its CSS only for the lifetime of this dialog and never style the desk.
const sheetStyles=`@scope (.mz-interview) {${style}}\n${controls}`
const timer=(n:number)=>[Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':')
const phases:Record<CallState['phase'],string>={connecting:'正在接通',asking:'知微正在询问',waiting:'等待回答',speaking:'正在回答',idle:'等待追问',listening:'正在倾听'}
const kinds:Record<Dialogue['kind'],string>={live:'实时生成',recorded:'预录音频',mic:'语音转写',typed:'文字输入',offline:'预置文本'}
const terms:Record<string,string>={lead:'当前',goal:'目标',open:'可转',bound:'指定',gross:'外协',demand:'试单意愿',bulk:'大货答复'}
const counterpart:Record<Organization['kind'],string>={
 '园区':'模拟园区','服务机构':'模拟机构','产业部门':'模拟部门','招商线索':'虚拟企业','本地企业':'虚拟企业'
}

/** Match the original survey's first question and its notebook to the
 * authorized contact. A park operator has no buyer's delivery history. */
function interviewFor(a:ReturnType<typeof assess>,org:Organization,request:string,question:string,records:Evidence[]){
 const gaps=a.gaps.filter(g=>g.org.id===org.id)
 const park=org.kind==='园区',investor=org.kind==='招商线索'
 const supplier=a.providers.some(p=>p.id===org.id)
 const topics:Partial<Record<Metric,string>>={
   power:'扣除已预留容量后，可以交付的配电余量还有多少？最快何时到位？',
   space:'扣除已预留厂房后，可连片交付的厂房还有多少平方米？',
   needPower:'一期启动至少需要多少千伏安的配电容量？可以分期投产吗？',
   needSpace:'一期需要多少连片厂房？最迟什么时候需要交付？',
   capacity:'拟投产的这条线，设计年产能是多少？',
   gate:'本地订单至少要覆盖年产能的百分之多少，才考虑落地？',
   slots:'下个月可以稳定留给本地企业的机时有多少小时？',
   batchHours:'每批含换线和检验，实际占用设备多少小时？',
   bulk:'打样以后，大货供应商审核通过了吗？买方有没有确认过正式订单？',
   lead:'从下单到'+a.s.process+'完成，最近三批平均需要几天？您希望压到几天？',
   open:'扣掉指定采购和已锁定合同，未来一年可以转给本地的有多少'+a.s.unit+'？'
 }
 const power=/配电|用电|电力|扩容|增容|千伏安|kva/i
 const space=/厂房|连片|用地|平方米|㎡/
 const explicit=/回访|打电话|核实|问问|追问|联系|核对/.test(request)
 let metric:Metric|undefined
 if(park||investor){
    if(power.test(request))metric=park?'power':'needPower'
    else if(space.test(request))metric=park?'space':'needSpace'
    else if(investor&&/筛选|覆盖率|约谈线|谈判条件|门槛/.test(request))metric='gate'
    else if(investor&&/产能|产量/.test(request))metric='capacity'
    else metric=gaps[0]?.metric??(park?'power':'capacity')
 }else if(supplier){
    metric=/大货|供应商审核|量产|准入|正式订单|后续采购/.test(request)?'bulk':
      /每批|一批|换线/.test(request)?'batchHours':gaps[0]?.metric??'slots'
 }else if(org.kind==='产业部门'){
    metric=gaps[0]?.metric
 }else if(explicit&&!/年可转|转单量|可转量|外协|下一年度/.test(request)){
    if(/大货|后续采购|正式下单/.test(request))metric='bulk'
    else if(/交期|打样|交付周期|首检|入库|需要几天|平均几天/.test(request))metric='lead'
    else if(/未来一年|全年|转本地/.test(request))metric='open'
 }
 metric??=gaps.find(g=>g.question===question)?.metric
 const gap=metric&&gaps.find(g=>g.metric===metric)
 const topic=gap?.question??(metric&&topics[metric])??(org.kind==='产业部门'?'最近一期本地配套率的统计范围和数据来源是什么？':question)
 const plan=survey(a,org,topic)
 let prior=priorNote(a,org,topic)
 if(metric&&prior?.f.metric!==metric){
    const f=a.get(org,metric).fact
    if(f&&typeof f.value==='number')prior={f,value:num(f.value),title:label(metric,a.s)+' '+displayValue(f,a.s),reason:gap?.why}
 }
 // Only a first-hand receipt or a previously confirmed record may appear
 // here. A simulation or a scenario in another meeting is never a source.
 const removed=new Set(records.flatMap(r=>r.invalidates?[r.invalidates]:[]))
 const recent=records.filter(r=>!r.simulation&&!removed.has(r.id)&&(r.org===org.id||r.provider===org.id))
 const selected=recent.findLast(r=>{
   if(metric==='bulk')return ['买方分配','供应意向','打样结果','交付回执','联系记录'].includes(r.kind)
   if(metric==='lead'||metric==='goal')return r.kind==='打样结果'&&r.days!=null
   if(metric==='open'||metric==='bound'||metric==='gross')return ['期间数量','年度可转','外协总量'].includes(r.kind)
   return false
 })
 if(selected)return {plan,prior:recordPage(selected)}
 if(metric==='bulk'&&prior?.f.metric!=='bulk'){
   const supporting=a.facts.filter(f=>f.org===org.id&&['supply','demand','slots','lead','bulk'].includes(f.metric))
   const f=supporting.findLast(f=>!expired(f))??supporting.at(-1)
   prior=f?{f,title:label(f.metric,a.s)+(typeof f.value==='number'?' '+displayValue(f,a.s):''),value:typeof f.value==='number'?num(f.value):f.date.slice(5).replace('-','.'),reason:'还要核对大货准入和买方实际分配。'}:undefined
 }
 return {plan,prior:prior&&factPage(prior)}
}

type JournalPage={tag:string,date:string,status:string,value:string,title:string,reason:string,quote:string,source:string}
function factPage({f,value,title,reason}:NonNullable<ReturnType<typeof priorNote>>):JournalPage{
 return {value,title,tag:'上次'+(f.origin==='走访'?'走访':f.origin==='语音回访'?'回访':'记录'),date:mmdd(f.date),
   status:expired(f)?'待更新':recordKind(f),reason:reason||f.quote,quote:reason?f.quote:'',source:f.source+'　·　'+f.scope}
}
function recordPage(r:Evidence):JournalPage{
 const value=r.value!=null?num(r.value):r.days!=null?num(r.days)+'天':r.batches?num(r.batches)+'批':'记录'
 const unit=r.value!=null?' '+value+' '+(r.unit??''):''
 const sample=r.kind==='打样结果'?'试样'+(r.batches?' '+num(r.batches)+' 批':'')+(r.days!=null?' · '+(/平均/.test(r.text)?'平均 ':'用时 ')+num(r.days)+' 天':''):''
 const title=sample||(r.kind==='期间数量'?r.scope+'记录':r.kind)+unit
 return {value,title,tag:r.approved?'上次记录':'本次补充',date:mmdd(new Date(r.timestamp).toISOString()),
   status:r.approved?'已归档':'未归档',reason:r.scope,quote:r.text,source:r.source+'　·　'+r.kind}
}

// Use the original journal artwork. Turn the small source labels into
// separate text runs so a remote Windows display can render them cleanly.
const Brief=memo(function Brief({tag,date,status,value,title,reason,quote,source}:JournalPage){
 const id='interview'+useId().replace(/[^a-z0-9]/gi,'')
 return <details className="call-brief">
   <summary>
    <svg viewBox="23 3 125 116" fill="none" aria-hidden="true">
      <Material id={id}/>
      <ellipse cx="84" cy="104" rx="67" ry="13" fill={url(id+'shade')} opacity=".53"/>
      <JournalBook id={id} chapter={{value}}/>
    </svg>
    <div>
     <div className="brief-meta">
       <span><Prose>{tag}</Prose></span>
       <time><Type>{date}</Type></time><i/><span><Prose>{status}</Prose></span><ChevronDown size={14}/>
     </div>
     <div className="brief-value"><Type>{title}</Type></div>
     <p><Type>{reason}</Type></p>
    </div>
   </summary>
   <div className="brief-source">{quote&&<p><Prose>{'“'+quote+'”'}</Prose></p>}<span><Prose>{source}</Prose></span></div>
 </details>
})

function closingPhrase(text:string){
 const phrase=text.match(/(?:[，、。！？；])([^，、。！？；\s]{3,8}[。！？])$/)
 return phrase?<>{text.slice(0,-phrase[1].length)}<span className="mz-utterance-ending">{phrase[1]}</span></>:text
}
const Words=memo(function Words({line,sector,question}:{line:Dialogue,sector:Industry,question?:string}){
 if(line.speaker!=='company'||line.cut)return <Prose>{closingPhrase(line.text)}</Prose>
 const notes=takeNotes(line.text,sector,question)
 const words=anchors(line.text,notes,sector)
 if(!words.length)return <Prose>{closingPhrase(line.text)}</Prose>
 return <Prose>{words.map(({start,end,idx},i)=><Fragment key={start}>
   {line.text.slice(words[i-1]?.end??0,start)}<mark data-word={notes[idx].metric}>{line.text.slice(start,end)}</mark>
 </Fragment>)}{closingPhrase(line.text.slice(words.at(-1)!.end))}</Prose>
})

/** Phrase timing comes from the audio device, not from an animation timer. */
function Speaking({line,channel,sector,question}:{line:Dialogue,channel:CallSession,sector:Industry,question?:string}){
 const [spoken,put]=useState(()=>channel.heard(line))
 useLayoutEffect(()=>{
   let handle=0,last=spoken
   function read(){
     const heard=channel.heard(line)
     if(heard.length>last.length){last=heard;put(heard)}
     handle=requestAnimationFrame(read)
   }
   read()
   return()=>cancelAnimationFrame(handle)
 },[channel,line])
 return <><Words line={{...line,text:spoken}} sector={sector} question={question}/><i className="voice-caret"/></>
}

type SpeechProps={live:CallState,sector:Industry,who:string,channel:RefObject<CallSession|undefined>,prior?:JournalPage}
function Transcript({live,sector,who,channel,prior}:SpeechProps){
 const history=useRef<HTMLDivElement>(null)
 const list=useRef<HTMLDivElement>(null)
 const pinned=useRef(true)
 const reading=useRef(false)
 const followedBefore=useRef(true)
 const [away,setAway]=useState(false)
 const {lines,caption,active,phase}=live
 const stick=()=>{
    const el=history.current
    if(!el)return
    if(pinned.current&&!reading.current)el.scrollTop=el.scrollHeight
    setAway(el.scrollHeight-el.scrollTop-el.clientHeight>18)
 }
 const resume=()=>{reading.current=false;pinned.current=true;stick()}
 useLayoutEffect(()=>{
   const observer=new ResizeObserver(stick)
   if(list.current)observer.observe(list.current)
   if(history.current)observer.observe(history.current)
   return()=>observer.disconnect()
 },[])
 useLayoutEffect(stick,[lines,caption,active,phase])
 const scroll=()=>{
    const el=history.current!
    const bottom=el.scrollTop+el.clientHeight>=el.scrollHeight-18
    pinned.current=!reading.current&&bottom
    el.classList.toggle('shifted',el.scrollTop>6)
    setAway(!bottom)
 }
 const waiting=phase==='waiting'||phase==='connecting'||phase==='asking'&&!active
 return <div className="mz-call-record">
   <div className="transcript" tabIndex={0} role="log" aria-label="回访实录" ref={history} onScroll={scroll}
        onClickCapture={e=>{
          const summary=(e.target as Element).closest('summary')
          if(summary){
            const expanding=!summary.parentElement?.hasAttribute('open')
            if(expanding){
              followedBefore.current=pinned.current
              reading.current=true
              pinned.current=false
            }else{
              reading.current=false
              pinned.current=followedBefore.current
            }
            requestAnimationFrame(()=>{
              const el=history.current
              if(!el||!summary.isConnected)return
              if(expanding)el.scrollTop=0
              else if(followedBefore.current){resume();return}
              scroll()
            })
          }
        }}
        onWheel={e=>{
          if(e.deltaY<0&&history.current!.scrollTop>0)pinned.current=false
          if(e.deltaY>0&&history.current!.scrollHeight>history.current!.clientHeight)reading.current=false
        }}
        onKeyDown={e=>{
          if(e.key==='PageUp'||e.key==='Home'||e.key==='ArrowUp')pinned.current=false
          if(e.key==='PageDown'||e.key==='ArrowDown')reading.current=false
          if(e.key==='End'){e.preventDefault();resume()}
        }}>
     <div ref={list}>
       {prior&&<Brief {...prior}/>}
       {lines.map((l,j)=>{
         const speaker=l.speaker==='company'?who:l.kind==='typed'||l.kind==='mic'?'我':'知微'
         const talking=l.id===active&&!l.cut
         return <div className={'utterance '+l.speaker+(l.cut?' cut':'')+(talking?' active':'')} key={l.id}>
          <div className="voice-by">
           <b><Prose>{speaker}</Prose></b><span><Prose>{timer(l.offset)}</Prose></span>
           <span><Prose>{l.cut?'已打断':kinds[l.kind]}</Prose></span>
          </div>
          <div className="voice-text">{talking&&channel.current?
            <Speaking line={l} channel={channel.current} sector={sector} question={lines[j-1]?.text}/>:
            <Words line={l} sector={sector} question={lines[j-1]?.text}/>}</div>
         </div>
       })}
       {caption&&<p className="muted"><Prose>{caption}</Prose></p>}
       {waiting&&<div className="speaking-dots" aria-label={phases[phase]}><i/><i/><i/></div>}
     </div>
   </div>
   {away&&<button className="mz-return-live" onClick={resume}><ArrowDown size={15}/><Prose>回到最新</Prose></button>}
 </div>
}

export default function Interview({call}:{call:OpenCall}){
 const [desk,s]=useDesk()
 const [live,state]=useState(initial)
 const [manual,take]=useState(false)
 const [text,setText]=useState('')
 const [queued,queue]=useState('')
 const [secs,clock]=useState(0)
 const [failure,fail]=useState('')
 const [slow,setSlow]=useState(false)
 const dialog=useRef<HTMLDialogElement>(null)
 const channel=useRef<CallSession>(undefined)
 const input=useRef<HTMLInputElement>(null)
 const ended=useRef(false)
 const b=s.boot.book
 const org=b.orgs.find(o=>o.id===call.org)!
 const [person,title]=org.person.split(' · ')
 const who=person||'企业联系人'
 const a=useMemo(()=>assess(b,call.sid),[b,call.sid])
 const [{plan,prior:previous}]=useState(()=>{
   const thread=s.threads.find(t=>t.id===call.thread)
   const request=thread?.turns.findLast(t=>t.from==='我')?.text??''
   return interviewFor(a,org,request,call.question,dataFor(s.records,call.thread,call.sid))
 })
 const story=plan.story&&b.demo
 const threshold=useMemo(()=>{
   const topic=s.threads.find(t=>t.id===call.thread)
   if(!topic?.memo.project||a.threshold==null)return
   const baseline=estimate(b,{sid:call.sid,query:call.question,intent:'项目评估',at:Date.now(),records:dataFor(s.records,call.thread,call.sid)})
   const row=baseline.rows.find(r=>r.org.id===org.id)
   if(!row||row.value!=null||baseline.remaining>=a.threshold)return
   return a.threshold-baseline.remaining
 },[call,b,s.records,s.threads,a.threshold])

 useLayoutEffect(()=>{
   const el=dialog.current!
   const prev=document.activeElement as HTMLElement|null
   el.showModal()
   el.focus({preventScroll:true})
   return()=>{el.close();if(prev?.isConnected)prev.focus({preventScroll:true})}
 },[])
 useEffect(()=>{
   try{
     const session=new CallSession({
       book:b.id,org:call.org,story,asCompany:false,topic:plan.opening,follow:plan.follow,
       cloud:!s.local&&s.boot.status.voice,onState:state,warning:fail
     })
     channel.current=session
     session.supervised=true
     const tick=setInterval(()=>clock(session.duration),500)
     return()=>{clearInterval(tick);session.dispose();channel.current=undefined}
   }catch{fail('未能启动音频，请检查浏览器音频设备后重试。')}
 },[])
 const completed=useMemo(()=>live.lines.filter(l=>l.id!==live.active&&!!l.text&&!l.cut),[live.lines,live.active])
 const {notes,clarify}=useMemo(()=>interviewLedger(completed,a.s),[completed,a.s])
 const choices=useMemo(()=>plan.follow(completed).choices,[completed,plan])
 const answered=completed.some(l=>l.speaker==='company')
 const speaking=live.phase==='asking'||live.phase==='speaking'||live.phase==='waiting'
 const quiet=live.mode==='live'&&story&&(live.phase==='waiting'||live.phase==='speaking'&&!live.lines.find(l=>l.id===live.active)?.text)
 useEffect(()=>{
    if(!quiet){setSlow(false);return}
    const handle=window.setTimeout(()=>setSlow(true),4150)
    return()=>clearTimeout(handle)
 },[quiet])
 useEffect(()=>{
    if(queued&&(live.phase==='asking'&&channel.current?.lastQuestion===queued||live.phase==='idle'&&!live.next||live.requestLead))queue('')
 },[live.phase,live.next,live.requestLead,queued])
 function transfer(on:boolean){
   const session=channel.current
   if(!session||on===manual)return
   if(on){session.takeOver();input.current?.focus({preventScroll:true})}
   else session.giveBack()
   queue('');take(on)
 }
 function interrupt(){
   if(!manual)transfer(true)
   if(channel.current?.data.phase!=='idle')channel.current?.interrupt()
   queue('');input.current?.focus({preventScroll:true})
 }
 function hang(){
   if(ended.current)return
   ended.current=true
   const session=channel.current
   if(session){session.interrupt();session.stopMic()}
   desk.endCall(session?.data.lines.filter(l=>l.text)??[],session?.duration??secs)
 }
 function ask(question:string){
   const value=question.trim()
   if(!value||!channel.current||!manual&&!!queued)return
   if(!manual&&(speaking||live.next))queue(value)
   channel.current.delegate(value)
   if(value===text.trim())setText('')
   input.current?.focus({preventScroll:true})
 }
 const phase=live.requestLead?'对方请求负责人接听':live.next?live.next+'…':
   live.mic==='on'&&live.phase==='idle'?'麦克风已开，可以直接说话':
   manual&&live.phase==='idle'?'你已接管，可以直接提问':live.phase==='speaking'?who+'正在回答':phases[live.phase]
 const source=live.mode==='live'?'通义千问 · 实时语音':live.mode==='offline'?(story?'本地演练 · 预录或文字':'本地演练 · 文字记录'):'正在连接实时语音'
 const disableInput=!manual&&!!queued
 const placeholder=manual?live.mode==='live'?'输入追问，或开麦直接说…':'输入你要问的话…':'让知微接着问…'
 const available=choices.filter(o=>!(speaking&&o.text===channel.current?.lastQuestion)&&o.reason!==live.next)
 return <dialog aria-label="模拟企业回访" aria-modal="true" className="mz-interview" ref={dialog}
   onCancel={e=>{e.preventDefault();hang()}}
   onKeyDown={e=>{e.stopPropagation()}}>
   <style>{sheetStyles}</style>
   <div className={'call-box'+(manual?' officer-on':'')}>
     <div className="call-left">
       <div className="call-label" title="仅模拟企业回访，不会真实外呼">
         <span className="online-dot"/><span><Prose>{manual?'你正接听 · 模拟':'模拟线路'}</Prose></span><i/><time><Prose>{timer(secs)}</Prose></time>
       </div>
       <div className="caller"><div><Prose>{org.name}</Prose></div><h2><Type>{who}</Type></h2><div><Prose>{title||org.kind}</Prose></div></div>
       <VoiceLake audio={channel}/><div className="call-horizon"/>
       <div className="voice-phase" role="status"><Prose>{phase}</Prose></div>
       <div className="voice-controls">
         <button className={live.muted?'selected':''} aria-label={live.muted?'恢复声音':'静音'} onClick={()=>channel.current?.mute()}>
           {live.muted?<VolumeX size={20}/>:<Volume2 size={20}/>}<span><Prose>{live.muted?'放声':'静音'}</Prose></span>
         </button>
         <button className={live.mic==='on'?'selected':''} disabled={live.mode!=='live'||live.mic==='request'}
           title={live.mode==='live'?'接管并使用麦克风，语音将送往实时语音模型':'麦克风仅用于实时语音回访'}
           onClick={()=>{if(!manual)transfer(true);void channel.current?.toggleMic()}}>
           {live.mic==='on'?<MicOff size={20}/>:<Mic size={20}/>}<span><Prose>{live.mic==='on'?'关麦':live.mic==='request'?'授权中':'开麦'}</Prose></span>
         </button>
         <button onClick={interrupt} disabled={!speaking&&!live.next} title="打断并接管回访">
           <Square size={17} fill="currentColor"/><span><Prose>打断</Prose></span>
         </button>
       </div>
       <div className="voice-provider"><Prose>{source}</Prose></div>
     </div>
     <div className="call-right">
       <div className="call-title">
         <Emblem office="info" size={37}/><h2><Prose>知微 · 产业信息助手</Prose></h2>
         <span className="badge" title="模拟回访，不会真实外呼"><Prose>{counterpart[org.kind]}</Prose></span>
         <button className="handover-line" onClick={()=>transfer(!manual)}><Prose>{manual?'交还知微':'我来接管'}</Prose></button>
         <button className="icon-btn" aria-label="关闭回访" title="结束回访并保留实录" onClick={hang}><X size={20}/></button>
       </div>
       <Transcript prior={previous} sector={a.s} who={who} live={live} channel={channel}/>
       {failure&&<div className="term-check" role="status"><AlertCircle size={16}/><span><Prose>{failure}</Prose></span></div>}
       {clarify&&<div className="term-check" role="status"><span><AlertCircle size={16}/><Prose>{clarify.period+'口径'}</Prose></span>
         <span><Prose>{(clarify.volume==null?'这笔量':num(clarify.volume)+' '+clarify.unit)+' 暂不计入年可转量'}</Prose></span></div>}
       {threshold!=null&&!notes.length&&!clarify&&!failure&&<div className="question-at-hand"><ClipboardCheck size={17}/><Prose>{'受托核对 · 年可转量是否达到 '+num(threshold,3)+' '+a.s.unit}</Prose></div>}
       {notes.length>0&&<div className="found-notes"><span><ClipboardCheck size={17}/><Prose>待核对</Prose></span>{notes.slice(0,4).map(n=>
         <b data-metric={n.metric} title={n.quote} key={n.metric}><Type>{(terms[n.metric]||label(n.metric,a.s))+(isText(n.metric)?'':' '+displayValue(n,a.s))}</Type></b>)}</div>}
       <div className="followup">
         <div className="follow-choices">
          {slow&&quiet?<button onClick={()=>channel.current?.fallback(true)}><Headphones size={16}/><Prose>暂未回应，切换本地演练</Prose></button>:
           disableInput?<span className="mz-next-question" title={queued}><Prose>{'下一句追问　'+queued}</Prose></span>:
           manual?<span className="mz-operator"><Prose>你正在接听，知微会继续记录</Prose></span>:
           available.slice(0,3).map(o=><button key={o.text} onClick={()=>ask(o.text)} title={o.text}><Prose>{'追问'+o.title}</Prose></button>)}
          {!manual&&live.phase==='idle'&&!answered&&!disableInput&&<button onClick={()=>ask(plan.opening)}><RotateCcw size={14}/><Prose>重新询问</Prose></button>}
         </div>
         <form className="follow-field" onSubmit={e=>{e.preventDefault();ask(text)}}>
           <label className="mz-interview-input">
             <input ref={input} maxLength={700} value={text} aria-label="输入追问" onChange={e=>setText(e.target.value)}
               placeholder={placeholder}
               onKeyDown={e=>{if(e.key==='Enter'&&(e.nativeEvent.isComposing||e.keyCode===229))e.preventDefault()}}/>
             {!text&&<span aria-hidden="true"><Prose>{placeholder}</Prose></span>}
           </label>
           <button type="submit" className="icon-btn" aria-label="追问" title={manual?'发送追问':'交给知微追问'} disabled={!text.trim()||disableInput}><ArrowUp size={19}/></button>
         </form>
         <button className="btn solid call-end" aria-label="结束回访" onClick={hang}><PhoneOff size={18}/><Prose>结束回访</Prose></button>
       </div>
     </div>
   </div>
 </dialog>
}
