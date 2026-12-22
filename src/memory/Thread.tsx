import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowRight,ChevronLeft,ChevronRight,AudioLines,FileText,GitCompareArrows,History,Play,Waypoints,X} from 'lucide-react'
import { chronicle,preferredCase } from '../../shared/memory.ts'
import type { Chapter } from '../../shared/memory.ts'
import {mmdd,num,pct,time} from '../../shared/format.ts'
import { useDesk } from '../store.tsx'
import {Badge,Button,IconButton,Mark} from '../ui.tsx'
import { Type } from '../Type.tsx'
import { FactReplay,recording } from '../Replay.tsx'
import { Thing } from './Things.tsx'
import {materialSound} from '../sounds.tsx'
import './thread.css'

function ChapterLinks({step,latest,read,ask,thread,auto}:{step:Chapter,latest:boolean,read:()=>void,ask:(v:number)=>void,thread:ReturnType<typeof chronicle>,auto:number}){
  const {show,go}=useDesk()
  const {a}=thread
  const kind=step.kind
  const task=step.action,fact=step.fact,call=step.interview
  const origin=!!step.version&&step.previous&&latest
  return <div className="moment-links">
    {kind==='call'&&fact&&<FactReplay key={auto} f={fact} auto={auto>0&&materialSound.allowed()} onFrame={ask} onRelease={()=>ask(0)}/>}
    {call&&<button onClick={()=>show({type:'interview',id:call.id})}>回访原文</button>}
    {fact&&<button onClick={()=>show({type:'evidence',id:fact.id})}>{kind==='invoice'?'看采购凭证':kind==='consignment'?'看签收凭证':'看当时记录'}</button>}
    {origin&&<button onClick={read}><GitCompareArrows size={14}/>重看这次变化</button>}
    {task&&<button onClick={()=>show({type:'task',id:task.id})}>{task.outcome?'查看行动结果':'查看安排'}</button>}
    {kind==='pattern'&&<button onClick={()=>go('insight',a.s.id)}>看产业观察</button>}
    {step.refs.length>0&&!task&&!call&&!origin&&<button onClick={read}>回查 {step.refs.length} 条依据</button>}
  </div>
}

export function Thread({sid,inquiry,dialog=false}:{sid:string,inquiry?:string,dialog?:boolean}){
  const {b,go,show,back}=useDesk()
  const q=preferredCase(b,sid,inquiry)
  const thread=useMemo(()=>chronicle(b,sid,q),[b,sid,q])
  const {story,a,heads,next,last}=thread
  const s=a.s
  const [active,pick]=useState<string>()
  const [progress,track]=useState(0)
  const [request,tape]=useState(0)
  const at=story.findIndex(x=>x.id===active)
  const i=at<0?story.length-1:at
  const step=story[i]
  const scroller=useRef<HTMLDivElement>(null)
  const motion=useRef(false)
  useEffect(()=>()=>track(0),[])
  useEffect(()=>{
    const strip=scroller.current
    if(!step||!strip)return
    const child=strip.querySelector<HTMLElement>('.moment.selected')
    if(!child)return
    const center=child.getBoundingClientRect().left+child.offsetWidth*.5
    const diff=center-strip.getBoundingClientRect().left-strip.clientWidth*.5
    if(strip.scrollWidth-strip.clientWidth>4){
      strip.scrollBy({left:diff,behavior:motion.current&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'instant'})
    }
    motion.current=true
  },[step])
  if(!step)return null
  const list=story.length
  const jump=(index:number,key=false,listen=false)=>{
    if(index<0||index>=list)return
    if(listen&&story[index].kind==='call'){
      tape(x=>x+1)
      track(0)
    }else if(index!==i)tape(0)
    if(index===i)return
    track(0);pick(story[index].id)
    materialSound.cue('sheet',index%5)
    if(key)scroller.current?.querySelectorAll<HTMLElement>('.moment')[index]?.focus({preventScroll:true})
  }
  const read=()=>{
    const v=step.version
    if(q&&step.previous&&v===last&&step.previous===q.versions.at(-2))return show({type:'change',inquiry:q.id,prev:step.previous.id})
    const o=step.observation
    const waits=step.refs.map(k=>b.facts.find(f=>f.id===k)).filter(f=>!!f&&f.metric==='lead'&&typeof f.value==='number')
    const expression=v&&v.capacity&&v.load!=null?num(v.volume)+' ÷ '+num(v.capacity)+' × 100% = '+pct(v.load):
      o?.wait!=null&&waits.length===o.firms.length?'（'+waits.map(f=>num(Number(f!.value))).join(' + ')+'）÷ '+o.firms.length+' = '+num(o.wait)+' 天':step.heading
    show({type:'calculation',proof:{title:step.tab+' · '+mmdd(step.at),value:step.value,expression,note:step.text,refs:step.refs}})
  }
  const later=story[i+1]
  const title=q?.question??s.name+' · 企业与园区'
  const target=later?'后来发生了什么':heads?'接着办':'今天的建议'
  const destination=later?.heading??heads?.title??next
  const inspect=()=>{
    if(later)jump(i+1)
    else if(heads)show({type:'task',id:heads.id})
    else go('insight',sid,q?.id)
  }
  return <section className={'memory-strip'+(dialog?' memory-dialog':'')} aria-label="事项回看">
    <header className="memory-head">
      <div className="thread-question">
        <div><History size={15}/><span>{s.name}</span><i/>事项回看</div>
        <h2 title={title}><Type>{title}</Type></h2>
      </div>
      <div className="step-by-step">
        <IconButton label="上一件记录" disabled={!i} onClick={()=>jump(i-1)}><ChevronLeft size={17}/></IconButton>
        <span>{String(i+1).padStart(2,'0')} <i>/</i> {String(list).padStart(2,'0')}</span>
        <IconButton label="下一件记录" disabled={i===list-1} onClick={()=>jump(i+1)}><ChevronRight size={17}/></IconButton>
      </div>
      {dialog?<IconButton label="关闭事项回看" onClick={back}><X size={19}/></IconButton>:
        <Button className="memory-print" size="sm" kind="border" icon={<FileText size={15}/>} onClick={()=>show({type:'handoff',sid,inquiry:q?.id})}>交接这件事</Button>}
    </header>
    <div className="memory-body scrollable">
      <div className="memory-rail" ref={scroller}>
        <div role="tablist" aria-label="关键记录" className={'memory-objects count-'+list} style={{minWidth:list*(dialog?108:133)+'px',maxWidth:Math.max(630,list*212)+'px'}}>
          {story.map((x,j)=><button key={x.id} type="button" className={'moment '+(j===i?'selected':'')+(j<i?' previous':'')+' t-'+x.kind}
            role="tab" aria-selected={j===i} aria-label={x.tab+' '+x.value} tabIndex={j===i?0:-1}
            onKeyDown={e=>{
              if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
                e.preventDefault()
                jump(e.key==='Home'?0:e.key==='End'?list-1:e.key==='ArrowRight'?Math.min(j+1,list-1):Math.max(j-1,0),true)
              }
            }}
            onClick={()=>jump(j,false,true)}>
            <div className="object-stage">
              <div className="object-frame"><Thing s={s} chapter={x} playhead={j===i?progress:0}/></div>
              {x.kind==='call'&&x.fact&&recording(b,x.fact)&&<span className={'tape-light'+(j===i&&progress>0?' active':'')}>{j===i&&progress>0?<AudioLines size={14}/>:<Play size={12} fill="currentColor"/>}</span>}
            </div>
            <span className="tick-track"><i/></span>
            <div className="moment-label"><span><Type>{x.tab}</Type></span><b>{x.value}</b></div>
          </button>)}
        </div>
      </div>
      <div className="selected-episode" key={step.id} role="tabpanel" aria-label={step.tab} aria-live="polite">
        <article>
          <div className="moment-time">{mmdd(step.at)} {time(step.at)}<i/>{step.actor}
            {step.fact?.correction&&<Badge tone="gold">经办人校订</Badge>}
          </div>
          <h3><Type>{step.heading}</Type></h3>
          <p><Type>{progress>0&&step.interview&&step.fact?'“'+step.fact.quote+'”':step.text}</Type></p>
          <ChapterLinks step={step} thread={thread} latest={!!q&&step.version===last&&step.previous===q.versions.at(-2)} read={read} ask={track} auto={request}/>
        </article>
        <button className="thread-next" onClick={inspect}>
          <span>{!later?<Mark size={21}/>:<Waypoints size={15}/>}{target}</span>
          <strong><Type>{destination}</Type></strong>
          <span>{later?mmdd(later.at):heads?heads.owner+' · '+mmdd(heads.due)+' 前':'看产业观察'}</span>
        </button>
      </div>
    </div>
  </section>
}
