import {pivot} from '../shared/dispatch.ts'
import {Emblem} from './strategy/Emblems.tsx'
import { Brief,priorNote } from './memory/Brief.tsx'
import { prepareLinks } from './atlas/snapshot.ts'
import { VoiceLake } from './model/VoiceLake.tsx'
import { materialSound } from './sounds.tsx'
import { Replay } from './Replay.tsx'
import { Type,Prose } from './Type.tsx'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Quote, Layers, PencilLine, AlertCircle, ArrowRight, ArrowUp, Check, CheckCheck, ChevronDown, ClipboardCheck, Ear, Headphones, History, MessageSquareText, Mic, MicOff, Phone, PhoneCall, PhoneOff, Play, Plus, RotateCcw, Square, Volume2, VolumeX, X } from 'lucide-react'
import { assess } from '../shared/analysis.ts'
import { currentFacts, displayValue, id, isText, label, mmdd, num, pct, time, unit, validNumber } from '../shared/format.ts'
import { survey } from '../shared/survey.ts'
import { Emphasis,AnswerPhrase,TapeSplit } from './model/Spoken.tsx'
import type { Dialogue, Draft, Fact, Metric, Industry } from '../shared/types.ts'
import { interviewLedger, makeDraft } from '../shared/extract.ts'
import { Button, CallButton, Badge, Field, IconButton, Mark, Sheet, Sources } from './ui.tsx'
import { useDesk } from './store.tsx'
import type { CallData, Panel } from './store.tsx'
import { CallSession,initial } from './audio.ts'
import './call.css'

const timer=(n:number)=>[Math.floor(n/60),n%60].map(x=>String(x).padStart(2,'0')).join(':')
const phaseLabel={connecting:'接通中',asking:'梦泽正在询问',waiting:'等待回答',speaking:'正在回答',idle:'等待追问',listening:'正在倾听'}
function Speaking({line,channel,s,question}:{line:Dialogue,channel:CallSession,s:Industry,question?:string}){
  const [spoken,setSpoken]=useState(()=>channel.heard(line))
  useEffect(()=>{
    const read=()=>{
      const text=channel.heard(line)
      setSpoken(before=>text.length>before.length?text:before)
    }
    read()
    const handle=setInterval(read,52)
    return()=>clearInterval(handle)
  },[channel,line])
  return <><Emphasis line={{...line,text:spoken}} s={s} question={question}/><i className="voice-caret"/></>
}
function Transcript({lines,active,company,caption,waiting=false,channel,brief,s}:{s:Industry,brief?:ReturnType<typeof priorNote>,lines:Dialogue[],active?:string,company:string,caption?:string,waiting?:boolean,channel?:CallSession}){
  const box=useRef<HTMLDivElement>(null)
  const pinned=useRef(true)
  useEffect(()=>{
    const el=box.current
    if(!el||active===undefined)return
    const stick=()=>{if(pinned.current)el.scrollTop=el.scrollHeight}
    const scroll=()=>{pinned.current=el.scrollTop+el.clientHeight>=el.scrollHeight-15;el.classList.toggle('shifted',el.scrollTop>6)}
    const resize=new ResizeObserver(stick)
    resize.observe(el)
    el.addEventListener('scroll',scroll,{passive:true})
    return()=>{resize.disconnect();el.removeEventListener('scroll',scroll)}
  },[])
  useEffect(()=>{
    if(pinned.current&&box.current&&active!==undefined)box.current.scrollTop=box.current.scrollHeight
  },[lines,caption,active,waiting])
  useEffect(()=>{
    const el=box.current
    if(!el||!active)return
    const last=el.querySelector('.utterance.active')
    if(!last)return
    const observer=new ResizeObserver(()=>{if(pinned.current)el.scrollTop=el.scrollHeight})
    observer.observe(last)
    return()=>observer.disconnect()
  },[active])
  return <div ref={box} className="transcript scrollable" aria-live="polite">
    {brief&&<Brief {...brief}/>}
    {lines.map((l,j)=><div className={'utterance '+l.speaker+(l.cut?' cut':'')+(l.id===active?' active':'')} key={l.id}>
      <div className="voice-by"><b><Type>{l.speaker==='company'?company:['recorded','live','offline'].includes(l.kind)?'梦泽':'我'}</Type></b><span><Type>{timer(l.offset)}</Type></span>
        {l.cut?<span><Type>已打断</Type></span>:<span><Type>{l.kind==='live'?'实时生成':l.kind==='recorded'?'预录':l.kind==='mic'?'语音转写':l.kind==='typed'?'文字输入':'预置文本'}</Type></span>}{active===undefined&&<Replay line={l} compact/>}</div>
      <div className="voice-text">{active===l.id&&channel?<Speaking line={l} channel={channel} s={s} question={lines[j-1]?.text}/>:<Emphasis line={l} s={s} question={lines[j-1]?.text}/>}</div>
    </div>)}
    {caption&&<p className="muted">{caption}</p>}
    {waiting&&<div className="speaking-dots"><i/><i/><i/></div>}
  </div>
}
export type CallBridge={
   take?:(on:boolean)=>void
   transfer?:(on:boolean,lines:Dialogue[])=>void
   join?:(request:boolean)=>void
   ask?:(text:string)=>void
   finish?:()=>void
   stop?:()=>void
   receive:(data:CallData)=>void
   heard:(lines:Dialogue[])=>void
 }
export function Call({p,bridge}:{p:Extract<Panel,{type:'call'}>,bridge?:CallBridge}){
  const [asCompany,setCompany]=useState(false)
  return <LiveCall key={Number(asCompany)} p={p} bridge={bridge} asCompany={asCompany} flip={()=>setCompany(!asCompany)}/>
}
function LiveCall({p,asCompany,flip,bridge}:{p:Extract<Panel,{type:'call'}>,bridge?:CallBridge,asCompany:boolean,flip:()=>void}){
  const {b,boot,back,show,toast}=useDesk()
  const org=b.orgs.find(o=>o.id===p.org)!
  const q=b.inquiries.find(q=>q.id===p.inquiry)
  const a=assess(b,org.sid,q?.plan)
  const key=pivot(b,q)
  const meeting=key?.row.org.id===p.org&&key.decisive?key:undefined
  const plan=survey(a,org,p.topic)
  if(p.asWritten&&p.topic&&plan.opening!==p.topic){plan.opening=p.topic;plan.initial=-1}
  const story=plan.story&&b.demo
  const who=org.person.split(' · ')[0]||'企业联系人'
  const [state,setState]=useState(initial)
  const [duration,setDuration]=useState(0)
  const [input,setInput]=useState('')
  const [confirm,setConfirm]=useState(false)
  const [operator,take]=useState(false)
  const [switching,setSwitching]=useState(false)
  const focus=useRef<HTMLInputElement>(null)
  const audio=useRef<CallSession|undefined>(undefined)
  useEffect(()=>{
    const session=new CallSession({onState:setState,story,asCompany,topic:plan.opening,follow:plan.follow,org:p.org,book:b.id,cloud:boot.status.voice&&b.model!=='local',warning:t=>toast(t,true)})
    session.supervised=!!bridge
    audio.current=session
    const tick=setInterval(()=>setDuration(session.duration),500)
    return()=>{session.dispose();clearInterval(tick)}
  },[])
  const completed=state.lines.filter(l=>l.id!==state.active&&!!l.text)
  const {notes,clarify}=interviewLedger(completed,a.s)
  const answered=completed.some(l=>l.speaker==='company'&&!l.cut)
  const autoFollow=!!state.next&&audio.current?.guided!==false
  const [silentLine,allowFallback]=useState(false)
  const quiet=state.mode==='live'&&story&&!asCompany&&(state.phase==='waiting'||state.phase==='speaking'&&!state.lines.find(l=>l.id===state.active)?.text)
  useEffect(()=>{
    if(!quiet){allowFallback(false);return}
    const timer=setTimeout(()=>allowFallback(true),4150)
    return()=>clearTimeout(timer)
  },[quiet])
  const hot=state.phase==='asking'||state.phase==='speaking'||state.phase==='waiting'
  const suggestions=asCompany?[]:plan.follow(completed).choices
  function finish(){
    if(!answered)return
    const lines=state.lines.map(l=>l.id===state.active&&!l.clip?{...l,cut:true}:l).filter(l=>l.text)
    if(state.muted)materialSound.set(false,false)
    audio.current?.dispose()
    if(bridge){bridge.receive({org:org.id,inquiry:p.inquiry,duration,lines});return}
    show({type:'review',call:{org:org.id,inquiry:p.inquiry,duration,lines},task:p.task},true)
  }
  function close(swap=false){
    setSwitching(swap)
    if(!answered){if(swap)flip();else back();return}
    audio.current?.interrupt()
    audio.current?.stopMic()
    setConfirm(true)
  }
  function transfer(on:boolean){
    const a=audio.current
    if(!a||on===operator||asCompany)return
    if(on)a.takeOver()
    else a.giveBack()
    take(on)
    bridge?.transfer?.(on,a.data.lines.filter(l=>l.id!==a.data.active&&!!l.text))
  }
  const completedCount=useRef(0)
  useEffect(()=>{
    if(!bridge)return
    bridge.take=transfer
    bridge.ask=(text:string)=>{audio.current?.delegate(text)}
    bridge.join?.(!!state.requestLead)
    bridge.stop=()=>{audio.current?.dispose()}
    bridge.finish=finish
    if(completed.length!==completedCount.current){
      completedCount.current=completed.length
      bridge.heard(completed)
    }
    // The survey itself decides when it has the answers it asked for.
    if(!operator&&!state.requestLead&&!asCompany&&state.phase==='idle'&&answered&&!autoFollow&&audio.current?.guided!==false&&notes.some(n=>n.metric==='open')&&!plan.follow(completed).next)finish()
  },[bridge,completed.length,state.phase,state.active,state.next,asCompany,answered,operator,state.requestLead])
  return <div className={'call-box'+(operator?' officer-on':'')}>
    <div className="call-left">
      <div className="call-label"><span className="online-dot"/><Type>{operator?'你正接听 · 模拟':'模拟线路'}</Type><i/><Type>{timer(duration)}</Type></div>
      <div className="caller"><div><Type>{org.name}</Type></div><h2><Type>{who}</Type></h2><div><Type>{asCompany?'由你扮演':org.person.split(' · ')[1]??org.kind}</Type></div></div>
      <VoiceLake audio={audio}/><div className="call-horizon"/>
      <div className="voice-phase"><Type>{silentLine&&quiet?'等待语音响应':autoFollow?state.next+'…':state.mic==='on'&&state.phase==='idle'?'麦克风已开，可以直接说话':asCompany&&state.phase==='idle'?'请以企业身份作答':asCompany&&state.phase==='speaking'?'梦泽正在询问':phaseLabel[state.phase]}</Type></div>
      <div className="voice-controls">
        <button className={state.muted?'selected':''} onClick={()=>audio.current?.mute()}>{state.muted?<VolumeX size={20}/>:<Volume2 size={20}/>}<span><Type>{state.muted?'放声':'静音'}</Type></span></button>
        <button className={state.mic==='on'?'selected':''} onClick={()=>{if(bridge&&!operator)transfer(true);void audio.current?.toggleMic()}} disabled={state.mode!=='live'||state.mic==='request'} title="使用麦克风，语音将送往百炼实时模型">{state.mic==='on'?<MicOff size={20}/>:<Mic size={20}/>}<span><Type>{state.mic==='on'?'关麦':state.mic==='request'?'授权中':'开麦'}</Type></span></button>
        <button onClick={()=>{if(bridge&&!operator)transfer(true);audio.current?.interrupt();focus.current?.focus()}} disabled={!hot}><Square size={17} fill="currentColor"/><span><Type>打断</Type></span></button>
      </div>
      <div className="voice-provider"><Type>{state.mode==='live'?'通义千问 · 实时语音':state.mode==='offline'?(story?'离线演练 · 预录音频':'离线演练 · 文字记录'):'连接实时语音…'}</Type></div>
    </div>
    <div className="call-right">
      <div className="call-title"><Emblem office="info" size={37}/><h2><Type>产业信息助手</Type></h2><Badge tone="gold">虚拟企业</Badge>{bridge&&!asCompany?<button className="handover-line push" onClick={()=>transfer(!operator)}><Type>{operator?'交还梦泽':'我来接听'}</Type></button>:<button className="swap-voice push" onClick={()=>close(true)}><Type>{asCompany?'切回自动回访':'我来扮演企业'}</Type></button>}<IconButton label="关闭回访" onClick={()=>close(false)}><X size={20}/></IconButton></div>
      <Transcript s={a.s} brief={priorNote(a,org,p.topic)} channel={audio.current} lines={state.lines} active={state.active} company={who} caption={state.caption} waiting={state.phase==='waiting'||state.phase==='connecting'||state.phase==='asking'&&!state.active}/>
      {clarify&&<div className="term-check" role="status"><span><AlertCircle size={15}/><Type>{clarify.period}口径</Type></span><Type>{clarify.volume==null?'这笔量':num(clarify.volume)+' '+clarify.unit} 暂不计入年可转量</Type></div>}
      {meeting&&!notes.length&&!clarify&&<div className="question-at-hand"><Scan size={17}/><Type>受托核对 · 年可转量是否达到 {num(meeting.required,3)} {meeting.unit}</Type></div>}
      {!!notes.length&&<div className="found-notes"><span><Scan size={16}/><Type>待核对</Type></span>{notes.slice(0,4).map(n=><b data-metric={n.metric} key={n.metric}><Prose>{isText(n.metric)?n.metric==='demand'?'试单意愿':label(n.metric):<>{({lead:'当前',goal:'目标',open:'可转',bound:'指定'} as Record<string,string>)[n.metric]||label(n.metric)} {displayValue(n,a.s)}</>}</Prose></b>)}</div>}
      <div className="followup">
        <div className="row follow-choices">
          {silentLine&&quiet?<button className="switch-offline" onClick={()=>audio.current?.fallback(true)}><Headphones size={14}/>暂时没有回应，切到离线演练</button>:null}
          {!(silentLine&&quiet)&&suggestions.slice(0,3).map(o=><button key={o.text} onClick={()=>audio.current?.ask(o.text,o.idx,false,true)} title={o.text}><Type>追问{o.title}</Type></button>)}
          {state.phase==='idle'&&!answered&&!asCompany&&<button onClick={()=>audio.current?.ask(plan.opening,plan.initial,true)}><RotateCcw size={13}/>重新询问</button>}
        </div>
        <form onSubmit={e=>{e.preventDefault();if(input.trim()){audio.current?.ask(input.trim());setInput('')}}} className="follow-field">
          <input aria-label={asCompany?"输入企业回答":"输入追问"} ref={focus} placeholder={asCompany?(state.mode==='live'?'输入企业回答，或开麦直接说…':'以企业身份回答…'):state.mode==='live'?'输入追问，或开麦直接说…':'输入想追问的内容…'} value={input} maxLength={800} onChange={e=>{setInput(e.target.value);if(audio.current)audio.current.guided=false}}/>
          <IconButton label={asCompany?"发送回答":"发送追问"} disabled={!input.trim()} type="submit"><ArrowUp size={17}/></IconButton>
        </form>
        <Button className="call-end" icon={hot&&!asCompany||autoFollow?<PhoneCall size={17}/>:<PhoneOff size={17}/>} onClick={finish} disabled={!answered||autoFollow||hot&&!asCompany}>{autoFollow?state.next+'…':hot&&!asCompany?'回访中…':('结束并核对'+(notes.length?' · '+notes.length+' 条':''))}</Button>
      </div>
    </div>
    {confirm&&<div className="call-exit"><div className="paper"><h2>{switching?'切换角色，重新回访？':'保留这次回访吗？'}</h2><p>{switching?'切换后会重新开始，当前对话不会入库。':'退出后不会保存通话内容。'}</p><div className="row wrapline"><Button kind="quiet" onClick={switching?flip:back}>{switching?'切换角色':'放弃记录'}</Button><Button kind="border" onClick={()=>setConfirm(false)}>继续回访</Button><Button onClick={finish}>结束并核对</Button></div></div></div>}
  </div>
}
function Scan({size}:{size:number}){return <ClipboardCheck size={size}/>}

export function Review({call,task}:{call:CallData,task?:string}){
  const {b,save,busy,show,go,toast,clear,route}=useDesk()
  const o=b.orgs.find(o=>o.id===call.org)!
  const s=b.sectors.find(s=>s.id===o.sid)!
  const q=b.inquiries.find(q=>q.id===call.inquiry)??b.inquiries.find(q=>q.sid===s.id&&q.plan.intent!=='study')
  const [ledger]=useState(()=>interviewLedger(call.lines,s))
  const [initialEntries]=useState(()=>{
    const notes=ledger.notes.slice()
    if(!notes.length) {
      const quote=call.lines.filter(l=>l.speaker==='company'&&!l.cut).map(l=>l.text).join(' ').slice(0,1000)
      notes.push({metric:'note',value:quote,quote})
    }
    return notes.map(n=>({...makeDraft(b,o.id,n.metric,n,true),checked:true}))
  })
  const [items,setItems]=useState(initialEntries)
  const [textOpen,openText]=useState<number>()
  const canFold=(i:number)=>items[i].quote===items[i].value&&i!==textOpen
  const [hover,setHover]=useState<Metric>(),[editing,setEditing]=useState<Metric>()
  const selectValue=(index:number)=>{
    const field=document.getElementById('r'+index) as HTMLInputElement|undefined
    if(!field)return
    if(field.disabled){field.closest('.answer-value')?.querySelector<HTMLInputElement>('input[type=checkbox]')?.focus();return}
    field.focus();field.select()
  }
  const [explanation,setExplanation]=useState('')
  const amended=items.filter((x,i)=>x.checked&&x.value!==initialEntries[i].value)
  const rows=items.filter(i=>i.checked).map(({checked,...rest})=>rest)
  const ok=rows.length&&rows.every(r=>r.scope.trim()&&r.quote.trim())&&rows.every(r=>typeof r.value==='number'?validNumber(r.metric,r.value):isText(r.metric)&&!!r.value.trim())
  const [history,setHistory]=useState(false)
  const [preview,setPreview]=useState(false)
  const [discard,setDiscard]=useState(false)
  useEffect(()=>{
    const check=(e:KeyboardEvent)=>{
      if(e.key!=='Escape'||busy||e.isComposing)return
      if(history)setHistory(false)
      else setDiscard(v=>!v)
    }
    document.addEventListener('keydown',check)
    return()=>document.removeEventListener('keydown',check)
  },[busy,history])
  const modify=(idx:number,change:Partial<Draft>&{checked?:boolean})=>setItems(old=>old.map((r,i)=>i===idx?{...r,...change}:r))
  const before=assess(b,o.sid,q?.plan)
  useEffect(()=>{
    const pre=window.setTimeout(()=>prepareLinks(before),410)
    return()=>clearTimeout(pre)
  },[])
  const active=currentFacts(b.facts)
  const preserved=rows.filter(r=>!isText(r.metric)&&r.resolution==='alongside'&&active.some(f=>f.org===o.id&&f.metric===r.metric&&f.trust==='verified'))
  const extra:Fact[]=rows.map(r=>({...r,id:id(),sid:s.id,createdAt:new Date().toISOString(),actor:b.owner,replaces:r.resolution==='replace'?active.filter(f=>f.org===o.id&&f.metric===r.metric).map(f=>f.id):[]}))
  const after=assess({...b,facts:[...b.facts,...extra]},o.sid,q?.plan)
  const follow=rows.some(r=>r.metric==='bulk')?after.purchase?.orders?.cross:undefined
  const transfer=rows.find(x=>x.metric==='open')?.value,locked=rows.find(x=>x.metric==='bound')?.value
  const split=typeof transfer==='number'&&typeof locked==='number'&&transfer+locked>0
  const onTime=after.waits.find(w=>w.org.id===o.id)
  const periodOnly=!!(onTime&&rows.some(r=>['lead','goal'].includes(r.metric))&&rows.every(r=>['lead','goal','supply','note','demand','progress'].includes(r.metric)))
  const feedback=onTime&&onTime.delta<=0?o.name+'达到自己的交期目标':after.bottleneck?after.slow.length+' 家都遇到'+s.process+'慢，先查'+s.service+'条件':o.name+'的'+s.process+'用时超过预期'
  const mismatch=after.gaps.find(g=>g.org.id===o.id&&['冲突','口径不符'].includes(g.type))
  async function confirm(){
    if(!ok)return
    materialSound.ready()
    const next=await save({type:'record',items:rows,call:{...call,correctionNote:amended.length?explanation.trim()||undefined:undefined},task})
    if(next)materialSound.cue('confirm')
    if(!next)return
    const changed=next.inquiries.find(n=>n.id===q?.id)
    if(changed&&changed.versions.length!>q!.versions.length){
      const inPlace=route.view==='cases'&&route.id===changed.id&&!!document.querySelector('.mission-book,.commission-room')
      clear()
      if(inPlace){window.scrollTo({top:0,behavior:'instant'});return}
      show({type:'change',inquiry:changed.id,prev:q!.versions.at(-1)?.id,justHeard:true})
    }else if(follow){
      go('insight',s.id,q?.id,o.id)
      toast(o.name+'反馈已存，已核采购量不变')
    }else if(periodOnly&&!mismatch){
      const observed=assess(next,s.id)
      go('insight',s.id,q?.id,o.id)
      toast(observed.slow.length+' 家'+s.process+'偏慢'+(observed.load!=null?'，订单覆盖率仍为 '+pct(observed.load,observed.rate):'，已更新产业观察'))
    }else{
      go('files',o.id);toast('回访已入库，原判断仍成立')
    }
  }
  const footer=<><Button kind="quiet" className="discard-btn" onClick={()=>setDiscard(true)}>放弃</Button><Button kind="border" onClick={()=>setHistory(!history)}>{history?'返回核对':'看通话原文'}</Button><Button loading={busy} disabled={!ok} onClick={confirm} icon={<Check size={17}/>}>确认入库并重算</Button></>
  if(discard)return <Sheet title="放弃这次记录？" footer={<><Button kind="border" onClick={()=>setDiscard(false)}>继续核对</Button><Button kind="danger" onClick={clear}>放弃记录</Button></>}><p>回访原文和未确认的记录将不会保存。</p></Sheet>
  return <Sheet width="large" title={history?'回访原文':'核对原话，再交给招商决策'} sub={o.name+' · '+o.person+'　 /　模拟回访 '+timer(call.duration)} close={false} footer={footer} className="review">
    {history?<Transcript s={s} lines={call.lines} company={o.person.split(' · ')[0]}/>:<>
      <div className="review-note"><Mark size={22}/><span><Prose>已选 {rows.length} 条，{amended.length?<><b>{amended.length} 条经办人校订</b>，原话仍保留。</>:<>按<b>企业口述</b>保存，保留原话。</>}</Prose></span></div>
      {ledger.other&&!ledger.clarify&&<div className="period-reviewed">
        <span><Type>{ledger.other.period}口径</Type></span>
        <Type>{ledger.other.volume!=null?num(ledger.other.volume)+' '+ledger.other.unit:'原话'} 留在原话中，按企业补充的年度量测算。</Type>
      </div>}
      {!!preserved.length&&<div className="verified-rec"><CheckCheck size={15}/> {preserved.map(x=>label(x.metric,s)).join('、')} 已有核实记录。这次口述将并列保留，可在适用范围里调整。</div>}
      <div className="answer-groups">
        {[...new Set(items.map(x=>x.quote))].map((quote,group)=>{
          const cluster=items.map((x,i)=>({x,i})).filter(r=>r.x.quote===quote)
          const line=call.lines.find(l=>l.speaker==='company'&&!l.cut&&l.text.includes(quote))
          return <section className="answer-group" key={group}>
            <AnswerPhrase text={quote} line={line} s={s} parts={cluster.map(({x,i})=>({index:i,n:initialEntries[i],selected:x.checked}))} active={hover??editing} focus={setHover} select={selectValue}/>
            <div className="answer-values">
              {cluster.map(({x,i})=><div className={'answer-value '+(x.checked?'':'skip')+(isText(x.metric)?' multiline':'')+((hover??editing)===x.metric?' matched':'')} key={i} data-field={x.metric} onMouseEnter={()=>setHover(x.metric)} onMouseLeave={()=>setHover(undefined)} onFocus={()=>setEditing(x.metric)} onBlur={()=>setEditing(undefined)}>
                <input type="checkbox" id={'check'+i} aria-label={'保留'+label(x.metric,s)} checked={x.checked} onChange={e=>modify(i,{checked:e.target.checked})}/>
                <label htmlFor={isText(x.metric)&&canFold(i)?'check'+i:'r'+i}><Type>{label(x.metric,s)}</Type></label>
                <div className={'unit-input '+(isText(x.metric)?'text':'')}>{isText(x.metric)?canFold(i)?<div className="quote-copy">
                    <span><Type>{x.checked?'按原话保存':'不再另记'}</Type></span>
                    <button id={'r'+i} type="button" disabled={!x.checked} onClick={()=>openText(i)}><PencilLine size={14}/><Type>校订表述</Type></button>
                  </div>:<textarea id={'r'+i} autoFocus={textOpen===i} value={x.value} disabled={!x.checked} onChange={e=>modify(i,{value:e.target.value})} onBlur={()=>{if(x.value===quote)openText(undefined)}}/>:<><input id={'r'+i} type="number" min={0} step="any" disabled={!x.checked} value={x.value} onChange={e=>modify(i,{value:e.target.value===''?'':Number(e.target.value)})}/><span>{unit(x.metric,s)}</span></>}</div>
              </div>)}
            </div>
            <details className="answer-scope">
              <summary><Type>{cluster[0].x.scope}</Type> <ChevronDown size={14}/></summary>
              {cluster.map(({x,i})=><div key={i} className="scope-choices"><span>{label(x.metric,s)}</span>
                <input aria-label={'适用范围 · '+label(x.metric,s)} maxLength={180} value={x.scope} onChange={e=>modify(i,{scope:e.target.value})}/>
                <select aria-label={'处理同项记录 · '+label(x.metric,s)} value={x.resolution} onChange={e=>modify(i,{resolution:e.target.value as Draft['resolution']})}>
                <option value="replace">更新原值，保留历史</option><option value="alongside">并列留存，差异待核</option></select>
              </div>)}
            </details>
          </section>
        })}
      </div>
      {!!amended.length&&<div className="amend-note">
        <div className="row spread"><b>本次按校订值重算</b><button onClick={()=>{setItems(prev=>prev.map((x,i)=>({...x,value:initialEntries[i].value})));setExplanation('')}}>恢复初记</button></div>
        <div className="amend-list">{amended.map(x=><span key={x.metric}>{label(x.metric,s)}　{displayValue(initialEntries.find(o=>o.metric===x.metric)!,s)} <ArrowRight size={14}/> <b>{x.value===''?'待填':displayValue(x,s)}</b></span>)}</div>
        <input value={explanation} maxLength={180} aria-label="校订说明" placeholder="补一句校订依据，方便下次核实（可选）" onChange={e=>setExplanation(e.target.value)}/>
      </div>}
      {ledger.clarify&&ok&&!periodOnly&&!mismatch?<div className="review-mismatch"><AlertCircle size={18}/><div><b><Type>还缺未来一年的可转量</Type></b><p><Type>{ledger.clarify.period}数量仅作记录，暂不调整年度转单判断。</Type></p></div></div>:follow&&ok?<div className="review-preview second-reading">
        <div><small><Type>{before.purchase?.org.name??'原企业'}已核采购</Type></small><b><Type>{before.purchase?.orders?.amount||'—'} · 保留</Type></b></div>
        <p><Type>{follow.status}</Type><span><Type>按这次口述安排核查。订单覆盖率仍为 {pct(after.load,after.rate)}。</Type></span></p>
      </div>:periodOnly&&!mismatch&&ok?<div className="review-preview second-reading">
        <div><small>{s.process}超出预期的企业</small><b>{before.slow.length} 家 <ArrowRight size={18}/> {after.slow.length} 家</b></div>
        <p><Type>{feedback}</Type><span><Type>共核对 {after.waits.length} 家　·　{after.load==null?'先核订单':'订单覆盖率不变，仍为 '+pct(after.load,after.rate)}</Type></span></p>
      </div>:split&&ok&&!mismatch&&!preview?<div className="review-allocation">
        <div className="allocation">
          <div><span><i/><Type>可转本地</Type><b><Type>{num(transfer,3)} {s.unit}</Type></b></span><span><i/><Type>客户指定</Type><b><Type>{num(locked,3)} {s.unit}</Type></b></span></div>
          <TapeSplit open={transfer} bound={locked}/>
        </div>
        <div className="allocation-target"><span><Type>确认后重算</Type></span><b><Type>{after.lead?.name||s.name} · {s.line}</Type></b></div>
        <button onClick={()=>setPreview(true)}><Type>预看影响</Type><ChevronDown size={14}/></button>
      </div>:mismatch?<div className="review-mismatch"><AlertCircle size={18}/><div><b>{mismatch.why}</b><p>仍可保留原话。本项在核清前不计入订单量。</p></div></div>:<div className={'review-preview '+(after.verdict==='check'?'warning':'')}>
        {ok&&after.load!=null?<><div><small>{after.verdict==='check'?'暂可计入的下限':'预计订单覆盖率'}</small><b>{pct(before.load,before.rate)} <ArrowRight size={19}/> {pct(after.load,after.rate)}</b></div>
        <p>{after.title}<span>{after.verdict==='check'?after.line:after.rate!=null?'项目方约谈门槛 '+pct(after.rate):'待核实门槛'}</span></p></>:<span>{ok?'已保留原话，待补项目条件。':'请选择要保存的记录，检查数值范围。'}</span>}
        {split&&preview&&<button className="push" onClick={()=>setPreview(false)}>看转单拆分</button>}
      </div>}
    </>}
  </Sheet>
}
export function InterviewPanel({interview}:{interview:string}){
  const {b}=useDesk()
  const c=b.interviews.find(x=>x.id===interview)!
  const o=b.orgs.find(o=>o.id===c.org)!
  return <Sheet title={o.name+' · 回访实录'} sub={mmdd(c.at)+' '+time(c.at)+' · 模拟线路 · '+timer(c.duration)} width="side">
    <Transcript s={b.sectors.find(s=>s.id===o.sid)!} lines={c.lines} company={o.person.split(' · ')[0]||o.name}/>
    <Sources ids={b.facts.filter(f=>f.interview===c.id).map(f=>f.id)} caption="入库记录"/>
  </Sheet>
}
