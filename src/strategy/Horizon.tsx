import {useEffect,useMemo,useRef,useState} from 'react'
import {Check,Factory,FileSearch2,PackageCheck,Pause,Play,RotateCcw,Wrench} from 'lucide-react'
import {milestones,outlook} from '../../shared/horizon.ts'
import type {Way,Milestone} from '../../shared/horizon.ts'
import type {Assessment} from '../../shared/analysis.ts'
import type {ActionKind,Inquiry} from '../../shared/types.ts'
import {mmdd,num,plus,today} from '../../shared/format.ts'
import {useDesk} from '../store.tsx'
import {Button,Badge} from '../ui.tsx'
import {Type} from '../Type.tsx'
import {materialSound} from '../sounds.tsx'
import {smallMotion} from '../model/Stock.tsx'
import {taskDraft} from '../plans.ts'
import {Diorama} from './Diorama.tsx'
import './horizon.css'

const wasReady=(p:Milestone,t:number)=>p.days!=null&&p.days<=t
function atDate(days:number){
  if(days>300000)return ''
  const date=plus(today(),Math.ceil(days))
  return (date.slice(0,4)===today().slice(0,4)?'':date.slice(0,4)+'年')+mmdd(date)
}
function nextTimeline(plan:Milestone[],max:number){
  let start=0,last=0
  return plan.flatMap(x=>{
    if(x.days==null)return []
    const transit=Math.round(500+1440*Math.sqrt(Math.max(0,(x.days-last)/max)))
    const segment={id:x.key,from:last,to:x.days,start,arrive:start+transit,finish:start+transit+1310}
    start=segment.finish;last=x.days
    return [segment]
  })
}
export function Horizon({a,q,launch}:{a:Assessment,q?:Inquiry,launch:(kind:ActionKind)=>void}){
  const {b,go,show,route}=useDesk()
  const rows=useMemo(()=>milestones(a),[a])
  const defaultWay=rows.find(x=>x.preferred)?.key??(a.blocked.length?'meet':rows[0].key)
  const requested=rows.find(r=>'horizon-'+r.key===route.focus)
  const [which,choose]=useState<Way>(requested?.key??defaultWay)
  const graph=useRef<HTMLElement>(null)
  useEffect(()=>{
    if(!requested)return
    choose(requested.key)
    const frame=requestAnimationFrame(()=>graph.current?.scrollIntoView({behavior:'instant',block:'center'}))
    return()=>cancelAnimationFrame(frame)
  },[route.focus])
  const [day,setDay]=useState(30)
  const [playing,play]=useState(false)
  const [paused,pause]=useState(false)
  const pauseFrom=useRef(0)
  const momentOfSound=useRef(0)
  const moment=useRef(0)
  const max=Math.max(30,...rows.map(x=>Math.ceil(x.days??0)))
  const dates=rows.filter(x=>x.days!=null)
  const any=!!dates.length
  const selection=rows.find(x=>x.key===which)!
  const on=wasReady(selection,day)
  const reached=rows.filter(x=>wasReady(x,day))
  const ticks=[0,Math.round(max/3),Math.round(max*2/3),max]
  const current=day/max
  const indicator=100*current+'%'
  const prior=useRef(reached.length)
  function update(val:number){
    const d=Math.max(0,Math.min(val,max))
    setDay(d)
  }
  function stop(){cancelAnimationFrame(moment.current);play(false);pause(false);pauseFrom.current=0}
  function setDate(value:number){stop();update(value)}
  function select(key:Way){
    stop();choose(key)
    if(which!==key)materialSound.cue('sheet',rows.findIndex(x=>x.key===key))
  }
  function rewind(){stop();choose(defaultWay);update(30)}
  function start(){
    if(playing){cancelAnimationFrame(moment.current);play(false);pause(true);return}
    const script=nextTimeline(rows,max)
    if(!script.length)return
    const first=script[0]
    const end=script.at(-1)!.finish
    const epoch=performance.now()-(paused?pauseFrom.current:0)
    if(!paused){prior.current=0;update(0);choose(first.id)}
    play(true);pause(false)
    let last=0
    function tick(now:number){
      if(now-last<33){moment.current=requestAnimationFrame(tick);return}
      last=now
      if(document.visibilityState==='hidden'){play(false);pause(true);return}
      const frame=Math.max(0,now-epoch)
      pauseFrom.current=frame
      const phase=script.find(x=>frame<x.finish)??script.at(-1)!
      choose(phase.id)
      const progress=Math.min(1,(frame-phase.start)/(phase.arrive-phase.start))
      update(progress>=1?phase.to:smallMotion()?phase.from:Math.floor(phase.from+(phase.to-phase.from)*progress*progress*(3-2*progress)))
      if(frame<end)moment.current=requestAnimationFrame(tick)
      else play(false)
    }
    moment.current=requestAnimationFrame(tick)
  }
  useEffect(()=>()=>{
    cancelAnimationFrame(moment.current)
  },[])
  useEffect(()=>{
    if(prior.current!==reached.length&&Date.now()-momentOfSound.current>165){
      materialSound.cue(reached.length>prior.current?'chime':'latch',reached.length)
      momentOfSound.current=Date.now()
    }
    prior.current=reached.length
  },[reached.length])
  function basis(){
    stop()
    const p=selection
    show({type:'calculation',proof:{
      title:p.target+' · '+p.source,value:p.days==null?'周期待核':num(p.days,3)+' 天',
      expression:p.days==null?'还缺同口径的周期记录':p.stage+'按 '+num(p.days,3)+' 天推算'+(atDate(p.days)?'，今天启动可到 '+atDate(p.days):''),
      note:p.key==='pilot'?'以安排好试单为止。企业的交付目标从资料齐备起另计，最后还要逐批验收。':
          p.key==='upgrade'?'以完成工位改造、达到调试节点为止。停机损失、实际节拍、改造报价要另行核实。':
          '以企业估计的建成试产时间为准。实际落地仍取决于订单、选址和园区承接条件。',
      refs:p.refs}})
  }
  function act(){
    stop()
    const item=selection
    if((item.trigger==='existing'||item.trigger==='outcome')&&item.existing)return show({type:'task',id:item.existing})
    if(item.trigger==='contact'&&q&&a.lead)return go('cases',q.id,'base','contact-'+a.lead.id)
    if(item.trigger==='contact'&&!a.lead)return show({type:'org',sid:a.s.id})
    if(item.trigger==='verify'||item.trigger==='contact'){
      const fields=taskDraft(b,a,'verify',q)
      const title=item.action+' · '+(b.orgs.find(x=>x.id===item.focus)?.name||a.s.name)
      const old=a.actions.find(t=>t.title===title&&['open','paused'].includes(t.status))
      if(old)return show({type:'task',id:old.id})
      return show({type:'newTask',fields:{...fields,title,org:item.focus,refs:item.refs,note:item.inquiry||item.description}})
    }
    launch(item.key)
  }
  const dayTitle=day?'第 '+num(day,3)+' 天':'今天'
  const progressText=any?reached.length?reached.length+' 项到达预计节点':'尚未到达首个节点':'周期待补充'
  return <section className="path-section horizon" ref={graph}>
    <div className="section-title">
      <h2><Type>三条路，怎么选</Type></h2>
      <button onClick={()=>{stop();show({type:'ask',sid:a.s.id,initial:'比较'+a.s.name+'的招商、技改和共享服务，优先做哪一项？',auto:true})}}><Type>再问梦泽</Type> </button>
    </div>
    <div className="timeline-paper paper">
      <div className="time-base">
        <div className="time-actions">
          <div>
            <div className="time-kicker"><span>假如今天同时启动</span><i/> <span>{atDate(day)}</span></div>
            <div className="time-title"><h3><Type>{dayTitle}</Type></h3><span><Type>{progressText}</Type></span></div>
          </div>
          <div className="row"><button aria-label="重置推演" className="time-reset" title="回到第 30 天" onClick={rewind}><RotateCcw size={15}/></button>
          <button className="time-start" onClick={start} disabled={!any}>{playing?<Pause size={14}/>:<Play size={14}/>}<Type>{playing?'暂停推演':paused?'继续推演':'播放推演'}</Type></button></div>
        </div>
        <div className="scale-grid" style={{'--now':indicator} as React.CSSProperties}>
          <div className="day-control">
            <small><Type>启动到各自节点</Type></small>
            <div className="day-dial">
              {ticks.map((x,i)=><span key={i} style={{left:100*x/max+'%'}}>{x===0?'今天':num(x)+'天'}</span>)}
              <div className="fine-divisions"/>
              <i style={{left:indicator}}/>
              <input aria-label="时间推演天数" type="range" min={0} max={max} step={1} value={day} onInput={e=>setDate(e.currentTarget.valueAsNumber)} aria-valuetext={dayTitle+'，'+progressText}
                onKeyDown={e=>{if(e.key==='Home'){setDate(0);e.preventDefault()}else if(e.key==='End'){setDate(max);e.preventDefault()}}}/>
            </div>
            <small><Type>推演结果</Type></small>
          </div>
          <div className="scale-rows">
            {rows.map(row=>{
              const result=outlook(row,day)
              const fraction=row.days!=null?row.days/max:0
              const Icon=row.key==='pilot'?PackageCheck:row.key==='upgrade'?Wrench:Factory
              return <button key={row.key} onClick={()=>select(row.key)} aria-label={'比较'+row.name} aria-pressed={which===row.key} className={'project-path way-'+row.key+(result.ready?' reached':'')+(row.days==null?' missing':'')}>
                <div className="route-step">
                  <span className="way-icon"><Icon size={17}/></span>
                  <div><b><Type>{row.name}</Type></b><small><Type>{row.stage} · {row.days==null?'待核':num(row.days,2)+' 天'}</Type></small></div>
                </div>
                <div className="way-track">
                  <i className="way-run" style={{width:100*fraction+'%'}}/>
                  <i className="way-lit" style={{width:100*Math.min(fraction,current)+'%'}}/>
                  {row.days!=null&&<i className="way-end" style={{left:100*fraction+'%'}}>{result.ready?<Check size={12}/>:null}</i>}
                </div>
                <span className="way-remaining"><Type>{result.status}</Type></span>
              </button>
            })}
            <div className="calendar-glass"><i/></div>
          </div>
        </div>
      </div>
      <div className="time-detail" key={which}>
        <div className="day-top"><span><Type>{selection.target}</Type></span>
          {selection.preferred?<Badge>优先验证</Badge>:<span className="day-beside">{selection.name}</span>}
        </div>
        <Diorama s={a.s} on={on} which={which} count={a.slow.length}/>
        <div className="time-facts">
          <h3><Type>{selection.days==null?selection.source+'待核':num(selection.days,3)+' 天 · '+selection.stage}</Type></h3>
          <p><Type>{selection.description}</Type></p>
        </div>
        <div className="time-options">
          <button onClick={basis}><FileSearch2 size={15}/><Type>看依据</Type></button>
          <Button size="sm" kind="light" onClick={act}>{selection.action}</Button>
        </div>
      </div>
    </div>
  </section>
}
