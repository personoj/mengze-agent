import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CirclePlay, FileSearch2, LockKeyhole, LockKeyholeOpen, RotateCcw, SlidersHorizontal, Waypoints, X } from 'lucide-react'
import type { Assessment } from '../../shared/analysis.ts'
import type { Fact, Inquiry, Version } from '../../shared/types.ts'
import { displayValue, label, mmdd, num, pct, relative, time } from '../../shared/format.ts'
import { checkRestriction } from '../work/release.ts'
import { takeNotes } from '../../shared/extract.ts'
import { useDesk } from '../store.tsx'
import { Button, IconButton, Mark } from '../ui.tsx'
import { Type,Prose } from '../Type.tsx'
import { prepareLinks } from '../atlas/snapshot.ts'
import { materialSound, SoundButton } from '../sounds.tsx'
import { FactReplay, recording, clipSource } from '../Replay.tsx'
import { limit, smallMotion, Stock, shelfVolume,stockShape } from './Stock.tsx'
import { DecisionPair } from './Tearoff.tsx'
import { ProductMark } from './ProductMark.tsx'
import { QuoteMark, useWaveform } from './QuoteMark.tsx'
import './studio.css'

type Focus='fixed'|'affected'|'held'
type Mode='prior'|'actual'|'what'
function useReversal(){
  const [progress,setProgress]=useState(smallMotion()?1:0)
  const animation=useRef(0)
  const current=useRef(progress)
  const destination=useRef(1)
  const mounted=useRef(false)
  const seek=useCallback((v:number)=>{
    cancelAnimationFrame(animation.current)
    destination.current=1
    current.current=smallMotion()?1:v
    setProgress(current.current)
  },[])
  const move=useCallback((target:number,duration:number,delay=0,reset=false)=>{
    cancelAnimationFrame(animation.current)
    destination.current=target
    if(smallMotion()){current.current=target;setProgress(target);return}
    const from=reset?0:current.current
    const start=performance.now()+delay
    if(reset){current.current=0;setProgress(0)}
    function tick(now:number){
      const f=limit((now-start)/duration)
      const next=from+(target-from)*(f*f*(3-2*f))
      current.current=next
      setProgress(next)
      if(f<1)animation.current=requestAnimationFrame(tick)
    }
    animation.current=requestAnimationFrame(tick)
  },[])
  useEffect(()=>{
    if(mounted.current)move(destination.current,50)
    else move(1,1880,665)
    mounted.current=true
    return()=>cancelAnimationFrame(animation.current)
  },[move])
  return {progress,move,seek}
}
export function Studio({a,q,from,to,fact,kept,justHeard}:{a:Assessment,q:Inquiry,from:Version,to:Version,fact:Fact,kept:string[],justHeard?:boolean}){
  const {b,show,back,go}=useDesk()
  const [mode,setMode]=useState<Mode>('actual')
  const [hover,setHover]=useState<Focus>()
  const [inspect,setInspect]=useState<Focus>()
  const [listening,setListening]=useState(false)
  const [position,clock]=useState(0)
  const [cells,setCells]=useState(20)
  const [reprise,setReprise]=useState(0)
  const lastStep=useRef({at:0,low:false})
  const lastChanged=useRef(0)
  const [flash,setFlash]=useState(0)
  const {progress,move,seek}=useReversal()
  useEffect(()=>{
    const pre=window.setTimeout(()=>prepareLinks(a),2550)
    return()=>clearTimeout(pre)
  },[])
  const s=a.s, u=s.unit, org=b.orgs.find(o=>o.id===fact.org)!
  const row=a.rows.find(r=>r.org.id===fact.org)
  const isQty=fact.metric==='open'&&!!row&&!row.missing
  const mainAmount=isQty?row.amount:0
  const recorded=recording(b,fact)
  const timing=useWaveform(clipSource(b.id,recorded?.clip),recorded?.text??fact.quote)
  const originalValues=useMemo(()=>takeNotes(fact.quote,s),[fact,s])
  const corrected=!!(fact.correction||row?.bound.fact?.correction&&row.bound.fact.interview===fact.interview)
  const matches=isQty&&!corrected&&originalValues.find(x=>x.metric==='open')?.value===mainAmount&&originalValues.every(x=>x.metric!=='bound'||row.bound.n==null||x.value===row.bound.n)
  const auto=!!(justHeard&&recorded&&matches&&!reprise&&recorded.text.length<59&&materialSound.allowed()&&!smallMotion())
  const [draft,setDraft]=useState(mainAmount)
  const fixed=to.volume-mainAmount
  const prevAmt=Math.max(0,from.volume-fixed)
  const cap=to.capacity!,gate=to.gate!,floor=to.threshold!
  const pivot=Math.max(0,floor-fixed)
  const ceiling=row?.gross.n??Math.max(mainAmount+(row?.bound.n??0),prevAmt,pivot)
  const talk=!!fact.interview
  const prior=mode==='prior',trying=mode==='what'
  const reveal=mode==='actual'&&progress<1
  const cur=trying?draft+fixed:to.volume
  const volume=trying?cur:shelfVolume(from.volume,to.volume,cells,cap,progress)
  const pctNow=volume*100/cap
  const below=volume<floor-1e-7
  const pctText=pct(pctNow,gate)
  useEffect(()=>{
    const previous=lastStep.current
    const portion=Math.min(cells,Math.ceil(Math.abs(from.volume-to.volume)/(cap/cells)))
    const step=Math.round(Math.abs(volume-from.volume)*cells/cap)
    if(previous.low!==below&&progress!==0&&performance.now()-lastChanged.current>120){
      setFlash(n=>n+1)
      if(previous.at!==0||progress>0&&progress<1)materialSound.cue('gate')
      lastChanged.current=performance.now()
    }else if(step>previous.at&&mode==='actual'&&progress>.025&&previous.at!==portion){
      if(!listening)materialSound.cue('sheet',step%6)
    }
    lastStep.current={at:step,low:below}
  },[below,progress,mode,cells])
  const cleared=from.volume>=floor&&to.volume<floor
  const changed=from.verdict!==to.verdict
  const meeting=a.actions.findLast(t=>t.kind==='meet'&&t.inquiry===q.id)
  const preserved=a.resources.every(r=>r.rest!=null&&r.rest>=0&&r.refs.length>0&&r.refs.every(i=>kept.includes(i)))
  const others=a.rows.filter(r=>r.org.id!==fact.org)
  const stable=preserved?'厂房与电力仍够用':others.length?others.map(x=>x.org.name).join('、')+'的量不变':'其他有效证据保留'
  const oldTitle=meeting&&from.verdict==='prepare'?'准备约谈'+(a.lead?.name||'项目方'):from.title
  const newTitle=to.verdict==='hold'?'暂缓引进'+s.line:to.title
  const complete=progress>.985&&!listening
  function clearVoice(){
    setListening(false);clock(0);setReprise(n=>n+1)
  }
  function replay(){setMode('actual');setInspect(undefined);setHover(undefined);clearVoice();move(1,1940,430,true)}
  function syncQuote(){
    setMode('actual');setInspect(undefined);setHover(undefined);setListening(true);clock(0)
    seek(matches?0:1)
  }
  function motion(p:number){
    clock(p)
    if(!matches)return
    const split=timing?.boundary??.32
    const t=limit((p-split*.8)/Math.max(.3,.82-split*.8))
    seek(t*.48+t*t*(3-2*t)*.52)
  }
  function release(){
    setListening(false);clock(0)
    move(1,330)
  }
  useEffect(()=>()=>setListening(false),[])
  function updateDraft(v:number){
    const amount=Math.max(0,Math.min(ceiling,v))
    if(Math.floor((draft+fixed)*20/cap)!==Math.floor((amount+fixed)*20/cap)&&performance.now()-lastChanged.current>115&&((draft+fixed>=floor)===(amount+fixed>=floor))){
      materialSound.cue('latch');lastChanged.current=performance.now()
    }
    setDraft(amount)
  }
  function pick(m:Mode){
    clearVoice();setMode(m);setInspect(undefined);setHover(undefined)
    if(m==='what'){setDraft(mainAmount);move(1,1)}
    else move(m==='prior'?0:1,740)
  }
  function sourceFor(key:Focus){
    if(trying)return
    materialSound.cue('choose');setInspect(inspect===key?undefined:key)
  }
  const tone=below?'low':'enough'
  const atNew=reveal?(cleared?below:from.volume<floor&&to.volume>=floor?!below:progress>.48):true
  const verdict=trying?(below?'订单仍不足以约谈':a.blocked.length?'订单过线，承接仍有缺口':'达到约谈线，仍需核实订单'):
    prior||!atNew?oldTitle:newTitle
  const count=a.slow.length
  const showConnect=a.bottleneck&&!trying&&!prior
  const contextSource=inspect==='held'?row?.bound.fact??fact:inspect==='affected'?prior?row?.gross.fact??fact:fact:undefined
  const paused=meeting?.status==='paused'&&['hold','blocked','check'].includes(to.verdict)
  const before=volume===from.volume
  const orderCaption=trying?'假设订单覆盖率':prior||before?'原估订单覆盖率':reveal?'正在重算订单覆盖率':'当前订单覆盖率'
  const balance=floor-volume
  const labelBalance=balance>0?'距约谈线还差 '+num(balance,4)+' '+u:Math.abs(balance)<.0001?'恰好达到项目方门槛':'高出约谈线 '+num(-balance,4)+' '+u
  const actor=a.slow.find(r=>r.org.id===org.id)
  const observed=actor&&a.get(actor.org,'lead').fact
  const related=!!(actor&&observed&&(observed.interview===fact.interview&&!!fact.interview||observed.createdAt===fact.createdAt))
  const hadAppointment=meeting&&['prepare','meet'].includes(from.verdict)
  const workLabel=hadAppointment?relative(meeting.due)+'约见'+(b.orgs.find(o=>o.id===meeting.org)?.name||a.lead?.name||'项目方'):oldTitle
  const removed=!!(atNew&&hadAppointment&&(paused||meeting.status==='withdrawn')&&['hold','blocked','check'].includes(to.verdict))
  const adjusted=!hadAppointment&&changed&&atNew
  const seal=removed?paused?'已暂停':'已撤回':adjusted?'已调整':hadAppointment?meeting.status==='done'?'已完成':atNew?'保留安排':'已安排':atNew?'未变':'原建议'
  const shortNote=removed?paused?'已采纳的安排，等经办人确认':to.verdict==='blocked'?'园区承接条件有变化':'订单低于 '+pct(gate)+' 的约谈门槛':hadAppointment?meeting.owner+'　·　'+mmdd(meeting.due)+' 行动簿':adjusted?'回到上一版看判断依据':'当时的招商建议'
  const canInk=removed||adjusted
  const previousInk=useRef(false)
  useEffect(()=>{
    if(canInk&&!previousInk.current&&mode==='actual'&&!smallMotion()){
      const timer=setTimeout(()=>materialSound.cue('stamp'),360)
      previousInk.current=true
      return ()=>clearTimeout(timer)
    }
    previousInk.current=canInk
  },[canInk,mode])
  const showQuote=mode==='actual'&&(!complete||listening)
  const hold=!reveal||trying||prior
  const locked=row?.bound.n??0
  const free=Math.max(0,ceiling-locked)
  const restricted=trying&&locked>0?{start:fixed+free,end:fixed+ceiling}:undefined
  const releaseVolume=locked?Math.max(0,draft-free):0
  const trialShift=releaseVolume>0
  const extra=Math.max(0,draft-mainAmount)
  const originalOrg=row?.gross.fact
  const permission=row&&locked>0?checkRestriction({b,show},a,q,row,releaseVolume,draft,pctText):undefined
  const verification=permission?.old
  function verifyRelease(){if(trialShift)permission?.show()}
  function keptBasis(){
    const items=a.resources.map(r=>(r.m==='power'?'电力':'厂房')+'余 '+num(r.rest,2)+(r.m==='power'?' kVA':' ㎡'))
    if(preserved)return show({type:'calculation',proof:{title:'保留的承接判断',value:'厂房与电力仍够用',expression:items.join('　·　'),note:'两项均按园区可用量减去项目需求计算。这次订单更新没有改动这四份记录。',refs:a.resources.flatMap(r=>r.refs)}})
    return show({type:'calculation',proof:{title:'保留的原始记录',value:kept.length+' 条',expression:stable,note:'这两版研判共同采用的证据。',refs:kept}})
  }
  return <div className={'studio '+tone+(trying?' trying':'')+(prior?' prior':'')+' scrollable'}>
    <div className="studio-top">
      <div className="row studio-identity"><Mark size={27}/><b><Type>{talk?(changed?'回访改判':'回访重算'):'证据重算'}</Type></b><i/><Type>{a.lead?.name??s.name} · {s.line}</Type></div>
      <span className="studio-meta">{mmdd(to.at)} {time(to.at)}　·　第 {q.versions.length} 版</span>
      <div className="studio-audio"><SoundButton/><IconButton label="关闭" onClick={back}><X size={21}/></IconButton></div>
    </div>
    <div className="studio-inner">
      <div className="studio-title">
        <div>
          <div className="studio-eyebrow"><span/><Type>{trying?'情景试算 · 不写入档案':prior?'回看当时的依据':reveal?'正在重算本地订单':changed?'建议已调整':'结论保留，数量已更新'}</Type></div>
          <h2 key={verdict}><Type>{verdict}</Type></h2>
        </div>
        <div className="studio-controls">
          <button onClick={()=>pick('prior')} className={prior?'active':''}><Type>{talk?'回访前':'更新前'}</Type></button>
          <button onClick={()=>pick('actual')} className={mode==='actual'?'active':''}><Type>{talk?'回访后':'更新后'}</Type></button>
          {isQty&&ceiling>0&&<button onClick={()=>pick('what')} className={trying?'active':''}><SlidersHorizontal size={14}/><Type>试算</Type></button>}
        </div>
      </div>
      {!trying?<div className="trigger-line">
        <div className="trigger-text">
          {isQty?<><button onClick={()=>show({type:'evidence',id:fact.id})}><Type>{org.name}</Type></button>
            <span><Type>{row.gross.n===prevAmt?'外协总量':'原计入量'}</Type></span>
            {prior?<strong><Type>{num(prevAmt,3)} {u}</Type></strong>:<><span><Type>{num(prevAmt,3)} {u}</Type></span><ArrowRight size={16}/><strong><Type>{corrected?'校订后可转':'可转'} {num(mainAmount,3)} {u}</Type></strong></>}
            {!prior&&row.bound.n!=null&&row.bound.n>0&&<span className="cause"><Prose><b>{num(row.bound.n,3)} {u}</b> 由客户指定原厂</Prose></span>}</>:
            <><span>{org.name} · {label(fact.metric,s)}</span><strong>{displayValue(fact,s)}</strong></>}
        </div>
        {!prior&&<FactReplay key={reprise} f={fact} auto={auto} onListen={syncQuote} onFrame={motion} onRelease={release}/>}
      </div>:<div className="drag-input">
        <div className="row spread"><label htmlFor="volume-what">假如{org.name}能转 <b>{num(draft,3)} {u}</b></label>
        {pivot<=ceiling&&<button onClick={()=>updateDraft(pivot)}>试试临界值 {num(pivot,3)} {u}</button>}</div>
        <input type="range" aria-label={'假设'+org.name+'可转数量'} id="volume-what" min={0} max={ceiling} step={ceiling>200?10:Math.min(.1,ceiling/100)} style={{background:'linear-gradient(to right,var(--tea) '+draft/ceiling*100+'%,#dce6df '+draft/ceiling*100+'%)'}} value={draft} onChange={e=>updateDraft(+e.target.value)}/>
      </div>}
      <div className="studio-floor">
        <div className="volume-title">
          <div className="studio-percent"><span><Type>{orderCaption}</Type></span><div>{!prior&&!trying&&!before&&<><del>{pct(from.load,from.gate)}</del><ArrowRight size={19}/></>}<strong><Type>{pctText}</Type></strong></div></div>
          <div className="studio-count"><div><b><Type>{num(volume,3)} {u}</Type></b><span><Prose> / 年产 {num(cap,3)} {u}</Prose></span></div>
          <span><Type>{labelBalance}</Type></span></div>
        </div>
        <Stock sector={s} capacity={cap} volume={cur} original={trying?cur:from.volume} fixed={fixed} flash={flash} onDrag={trying?(x=>updateDraft(Math.round((x-fixed)*10)/10)):undefined} gate={gate} affected={isQty?org.name:''} hypothetical={trying} restricted={restricted}
          onCells={setCells} progress={trying?1:progress} deduction={row?.bound.n!=null&&Math.abs(row.bound.n-(from.volume-to.volume))<.00001?'原厂锁定':'扣减'} emphasize={hover??inspect} onSource={trying||!hold?undefined:sourceFor} onInspect={trying||!hold?undefined:setHover}/>
        {inspect&&<div className="studio-annotation">
          {inspect==='fixed'?others.map(r=><button key={r.org.id} onClick={()=>show({type:'evidence',id:r.open.refs[0]||r.gross.refs[0]||r.refs[0]})}>{r.org.name}　{num(r.amount,3)} {u} </button>):contextSource&&<button onClick={()=>show({type:'evidence',id:contextSource.id})}>{contextSource.quote}</button>}
          <IconButton label="收起依据" onClick={()=>setInspect(undefined)}><X size={15}/></IconButton>
        </div>}
      </div>
      <div className="studio-outcome" aria-live="polite">
        {trying?<><p>档案仍按 {num(mainAmount,3)} {u} 计入，覆盖率 {pct(to.load,to.gate)}。</p><Button size="sm" kind="border" onClick={()=>pick('actual')}>回到已确认的记录</Button></>:prior?<><p>{from.line}</p><Button size="sm" kind="border" onClick={replay} icon={<CirclePlay size={15}/>}>重看变化</Button></>:<>
          <DecisionPair title={workLabel} second={shortNote} seal={seal} warning={canInk} stamp={canInk} when={hadAppointment?meeting.due:undefined} stable={stable} kept={kept.length} park={preserved}
            power={a.resources.find(r=>r.m==='power')?.rest??undefined} space={a.resources.find(r=>r.m==='space')?.rest??undefined}
            onAgenda={()=>hadAppointment?show({type:'task',id:meeting.id}):pick('prior')} onBasis={keptBasis}/>
        </>}
      </div>
      {trying&&<div className={'unlock-panel '+(trialShift?'conditional':'')}>
        <div className="unlock-icon">{trialShift?<LockKeyholeOpen size={19}/>:locked>0?<LockKeyhole size={19}/>:<FileSearch2 size={19}/>}</div>
        <div className="flex1"><h3><Type>{trialShift?'先问清 '+num(releaseVolume,3)+' '+u+' 能不能换供应商':locked>0?'客户指定的 '+num(locked,3)+' '+u+' 目前不能动':'能转多少，还要核对实际订单'}</Type></h3>
          <p>{trialShift?'金色部分需要客户书面同意，原约谈安排不变。':extra?'多出的 '+num(extra)+' '+u+' 还要有脱敏订单或排产表佐证。':pivot<=ceiling?'其他企业的 '+num(fixed,3)+' '+u+' 不变，单独试算'+org.name+'的可转量。':'即使全部转回，也还差 '+num(pivot-ceiling)+' '+u+'。'}</p></div>
        {trialShift?<Button size="sm" onClick={verifyRelease}>{verification?'查看已有核查':'核实放开条件'}</Button>:<Button size="sm" kind="border" onClick={()=>show({type:'evidence',id:row?.bound.fact?.id??fact.id})}>查原始依据</Button>}
      </div>}
      {prior&&<div className="unlock-panel">
        <div className="unlock-icon"><FileSearch2 size={21}/></div>
        <div className="flex1"><h3><Type>{originalOrg&&row?.gross.n===prevAmt?'当时把外协总量当成了可转上限':'当时按 '+num(from.volume)+' '+u+' 本地订单测算'}</Type></h3>
          <p>{originalOrg&&row?.gross.n===prevAmt?org.name+'当时只报了总数，还没区分客户指定和自主采购。':from.reason}</p></div>
        {originalOrg&&<Button size="sm" kind="border" onClick={()=>show({type:'evidence',id:originalOrg.id})}>看当时记录</Button>}
      </div>}
      {mode==='actual'&&<div className="studio-pivot">
      {showQuote&&<QuoteMark speaker={corrected?'校订前的原始记录':talk?(org.person.split(' · ')[0]||org.name):org.name} quote={recorded?.text??fact.quote} timing={timing} position={listening?position:progress} open={mainAmount} bound={row?.bound.n} unit={u} playing={listening}/>}
      {showConnect&&<div className={'studio-bridge '+(complete?'settled':'')}>
        {count<5?<div className="linked-samples">
          {a.slow.slice(0,3).map((w,i)=><ProductMark sector={s} size={35} key={w.org.id} index={Math.max(0,a.local.findIndex(v=>v.id===w.org.id))}/>)}
        </div>:<div className="linked-mark"><Waypoints size={22}/></div>}
        <div className="flex1"><h3><Type>{related?org.name+'等了 '+num(actor.current)+' 天，另外 '+(count-1)+' 家也在等'+s.process:count+' 家企业都在等'+s.process}</Type></h3>
          <p><Type>{(related?a.slow.filter(w=>w.org.id!==org.id):a.slow).slice(0,3).map(w=>w.org.name+' '+num(w.current)+' 天').join('、')}。{count} 家平均 {num(a.waitAvg)} 天。</Type></p></div>
        <Button onClick={()=>go('insight',q.sid,q.id)}>查看 {count} 家企业的共同难题</Button>
      </div>}
      {!a.bottleneck&&mode==='actual'&&complete&&<div className="unlock-panel"><div className="unlock-icon"><FileSearch2 size={21}/></div><div className="flex1"><h3><Type>{a.next}</Type></h3><p>{a.line}</p></div><Button size="sm" onClick={()=>go('cases',q.id)}>继续研判</Button></div>}
      </div>}
      <div className="studio-bottom"><button onClick={()=>go('cases',q.id)}><Type>查看完整研判</Type> </button>
        {mode==='actual'&&<button className="play-transition" onClick={replay}><RotateCcw size={14}/><Type>重看变化</Type></button>}
        {!prior&&!trying&&<button onClick={()=>show({type:'evidence',id:fact.id})}><FileSearch2 size={14}/><Type>{talk?'回访原文与出处':'查阅本次证据'}</Type></button>}
        {prior&&<Button kind="link" onClick={()=>pick('actual')}>回到当前判断</Button>}
      </div>
    </div>
  </div>
}
