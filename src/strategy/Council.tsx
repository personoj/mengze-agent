import {useId,useMemo,useState} from 'react'
import {BookOpenText,ChevronDown,Download,FileSearch,FolderClock,History,RotateCcw} from 'lucide-react'
import type {Inquiry,Turn} from '../../shared/types.ts'
import {council,priorityRule,type Agenda,type Council} from '../../shared/council.ts'
import {answerTag,isScenario} from '../../shared/agent.ts'
import {mmdd,num,time} from '../../shared/format.ts'
import {useDesk} from '../store.tsx'
import {Type,Vignette} from '../Type.tsx'
import {AskBar,Back,Button,Sources} from '../ui.tsx'
import {purchaseDraft,taskDraft} from '../plans.ts'
import {Dial} from '../model/Dial.tsx'
import {ParkModel} from '../model/Tearoff.tsx'
import {ProductMark} from '../model/ProductMark.tsx'
import {materialSound} from '../sounds.tsx'
import {Diorama} from './Diorama.tsx'
import {saveMinutes} from './minutes.ts'
import './council.css'

const ordinal=(i:number)=>(i+1).toString().padStart(2,'0')

function Workpiece({item}:{item:Agenda}){
  const {a}=item
  const grid=a.resources[0]
  if(a.blocked.some(x=>x.m==='power')&&grid.available.n!=null&&grid.need!=null&&!a.impact&&!a.bottleneck)return <Dial draw={grid.need} supply={grid.available.n} max={Math.max(grid.need,grid.available.n)}/>
  if(!a.impact&&a.bottleneck)return <Diorama which={a.capacityShortfall?'upgrade':'pilot'} s={a.s} count={a.slow.length} on/>
  if(a.impact||item.next.probe){
    const clients=a.result?.participants??[...a.slow.map(r=>r.org.id),...(item.next.probe?[item.next.probe.id]:[])]
    return <div className="council-samples">
      {clients.slice(0,3).map((id,i)=><div key={id} style={{'--tilt':(i-(Math.min(clients.length,3)-1)*.5)*10+'deg'} as React.CSSProperties}>
        <ProductMark sector={a.s} size={78} index={Math.max(0,a.local.findIndex(o=>o.id===id))}/>
      </div>)}
    </div>
  }
  return <ParkModel power={grid.rest??undefined} space={a.resources[1].rest??undefined}/>
}

function Decision({item,place}:{item:Agenda,place:number}){
  const {show,b,go}=useDesk()
  const {a,next}=item
  const s=a.s,p=a.purchase
  const original=b.inquiries.find(q=>q.sid===s.id&&q.plan.intent!=='compare'&&q.plan.intent!=='study'&&!isScenario(q.plan))
  const follow=p?.orders
  const peer=follow?.stage==='stayed'&&b.demo&&!follow.cross?follow.who:undefined
  const current=a.pilot??follow?.cross?.proof??(p?.pending?p.follow:follow?.pending)
  const old=current??(!a.impact?next.existing:undefined)
  const purchase=p&&!p.stale&&!p.pending&&!follow?.stale?purchaseDraft(b,a,original):undefined
  const trial=!a.impact&&!a.pilot&&next.candidate
  const visit=next.probe
  const investigate=()=>go('insight',s.id,original?.id)
  const open=()=>{
    if(old)return show({type:'task',id:old.id})
    if(peer)return show({type:'call',org:peer.id,topic:follow?.ask,inquiry:original?.id})
    if(purchase){
      const matching=a.actions.find(t=>t.title===purchase.title&&(t.status==='open'||t.status==='paused'))
      return matching?show({type:'task',id:matching.id}):show({type:'newTask',fields:purchase})
    }
    if(trial)return show({type:'newTask',fields:taskDraft(b,a,'pilot',original)})
    if(visit)return show(b.demo?{type:'call',org:visit.id,inquiry:original?.id,topic:next.question}:{type:'import',sid:s.id,org:visit.id})
    if(!a.impact&&a.blocked.length&&next.matching)return show({type:'newTask',fields:taskDraft(b,a,'verify',original,next.matching)})
    investigate()
  }
  const label=old?old.status==='done'?'看核查结果':old.status==='paused'?'核对暂停原因':old.kind==='pilot'?'跟进试单':old.kind==='meet'?'查看约见':old.kind==='verify'?'跟进核查':'查看行动':
    peer?'回访'+peer.name:purchase?(follow&&follow.stage!=='empty'?follow.label:p?.n==null?'核对首笔采购':'跟踪复购与交付'):trial?'安排'+s.service+'试单':visit?b.demo?'回访'+visit.name:'补充走访':
    !a.impact&&a.blocked.length&&next.matching?'交办核查':a.impact?'复盘试单和采购':'查看产业观察'
  const more=!!(old||peer||purchase||trial||visit||!a.impact&&a.blocked.length&&next.matching)
  return <aside className="paper council-focus" aria-live="polite">
    <div className="council-top"><div><span><Type>{ordinal(place)}</Type></span><b><Type>{s.name}</Type></b></div><span><Type>{place===0?'优先跟进':item.group}</Type></span></div>
    <div key={'note-'+s.id} className="council-note">
      <div className="council-spot"><Workpiece item={item}/></div>
      <h2><Type>{item.action}</Type></h2>
      <p><Type>{item.text}</Type></p>
      {old&&<button className="council-at" onClick={()=>show({type:'task',id:old.id})}><FolderClock size={15}/><Type>{old.owner}　·　{mmdd(old.due)} 前</Type></button>}
    </div>
    <div className="council-hand">
      <Button onClick={open}>{label}</Button>
      {more&&<button onClick={investigate}><Type>看全貌</Type></button>}
    </div>
    {item.refs.length>0&&<details className="council-sources" key={'refs-'+s.id}>
      <summary><FileSearch size={15}/><Type>查看 {item.refs.length} 条相关依据</Type><ChevronDown size={14}/></summary>
      <Sources ids={item.refs} caption="" max={4}/>
    </details>}
  </aside>
}

function Traces({c,choice,animate}:{c:Council,choice:string,animate:number}){
  const id='flow'+useId().replace(/\W/g,'')
  const colors=['#187a68','#b2783c','#638699','#907a66','#577765']
  const list=c.order.map((sid,n)=>({sid,n,from:c.was.indexOf(sid)}))
  const mid=(x:number)=>x*100+50
  const ordered=list.sort((x,y)=>Number(x.sid===choice)-Number(y.sid===choice))
  return <svg className="order-wires" key={animate} viewBox={'0 0 205 '+c.order.length*100} preserveAspectRatio="none" aria-hidden="true" fill="none">
    {ordered.map(({sid,n,from})=>{
      const y0=mid(from),y=mid(n)
      const path=`M0 ${y0} H21 C90 ${y0} 115 ${y} 182 ${y} H198`
      const e=id+'p'+n,z=id+'g'+n
      const color=colors[n%colors.length]
      const active=sid===choice
      return <g key={sid} opacity={active?1:.68}>
        <defs>
          <path id={e} pathLength="1" d={path}/>
          <linearGradient gradientUnits="userSpaceOnUse" id={z} x1="0" x2="205">
            <stop stopColor={color} stopOpacity=".25"/><stop offset=".62" stopColor={color} stopOpacity=".8"/><stop offset="1" stopColor={color}/>
          </linearGradient>
        </defs>
        <use href={'#'+e} stroke="#ffffff" strokeWidth={active?19:14}/>
        <use className="wire-paint" href={'#'+e} stroke={'url(#'+z+')'} strokeWidth={active?11:8}/>
        <use className="wire-gilt" href={'#'+e} stroke={color} strokeWidth="1.2" transform={'translate(0 '+(active?-7.4:-5.4)+')'}/>
        <use className="wire-paint" href={'#'+e} stroke="#ffffff" strokeWidth=".85" transform="translate(0 -2.8)" opacity=".72"/>
        <use className="wire-current" href={'#'+e} stroke="#f5f5cf" strokeWidth="1.7" strokeDasharray=".08 .92"/>
        <g fill={color}>
          <circle cx="2" cy={y0} r="4.1" fill="#fbfdf8" stroke={color} strokeWidth="1.9"/>
          <path className="wire-end" d={'M193 '+(y-11)+'l14 11-14 11-4 0 7-11-7-11Z'}/>
        </g>
      </g>
    })}
  </svg>
}
function Ranking({c,choice,choose}:{c:Council,choice:string,choose:(id:string)=>void}){
  const {show}=useDesk()
  const [animation,start]=useState(0)
  const [rules,toggle]=useState(false)
  const swapped=c.moved
  const open=()=>{start(k=>k+1);materialSound.cue('sheet',2)}
  const title=c.changedLeader?'优先顺序变了':swapped?'跟进顺序有调整':'先办哪些事'
  const proof=c.trial??c.cause
  const a=c.rows[0].a
  const switchWhen=a.impact&&!a.completedTrial?'上轮试单仍有问题。先核对未达标的批次和费用，确认能稳定交付再扩围。':
    a.purchase?'交样改善后，继续追踪本地采购与旺季交付。出现退回、延误或未下单，重新检查原因。':
    a.bottleneck&&a.readiness&&a.target!=null?'验收至少 '+num(a.rules.samples)+' 批，每批 '+num(a.target)+' 天内交付且总支出不超预算，才能转入跟踪。':
    a.blocked.length?'拿到可兑现的园区要素和日期后，重新判断分期投产是否可行。':
    '同一环节有 '+a.rules.common+' 家企业超期时，再一起比较共享、技改与招商。'
  return <section className="paper priorities">
    <div className="order-heading">
      <h2><Type>{title}</Type></h2>
      {swapped&&<button onClick={open}><RotateCcw size={14}/><Type>重看变化</Type></button>}

    </div>

    <div className={'order-compare'+(swapped?' shifted':'')}>
      {swapped&&<div className="order-from">
        <div className="order-label"><Type>{c.actionPhase}</Type></div>
        <div className="order-then">{c.was.map((id,i)=>{
          const item=c.rows.find(x=>x.sid===id)!
          return <button key={id} aria-label={'回看'+item.a.s.name+'的顺序'} onClick={()=>choose(id)} className={id===choice?'chosen':''}>
            <span><Type>{ordinal(i)}</Type></span>
            <b><Type>{item.a.s.name}</Type></b>
          </button>
        })}</div>
      </div>}
      {swapped&&<div className="order-graph"><Traces c={c} choice={choice} animate={animation}/></div>}
      <div className="order-to">
        {swapped&&<div className="order-label"><Type>现在</Type></div>}
        <div className="order-now" key={animation}>
          {c.rows.map((item,i)=>{
            const a=item.a,selected=item.sid===choice
            const shift=swapped?c.was.indexOf(item.sid)-i:0
            return <button key={item.sid} aria-pressed={selected} aria-label={'了解'+a.s.name+'的安排'} onClick={()=>choose(item.sid)}
              className={'council-row '+(selected?'chosen ':'')+(shift?'swap':'')}>
              <div className="council-number"><Type>{ordinal(i)}</Type></div>
              <Vignette s={a.s}/>
              <div className="order-subject">
                <div><b><Type>{a.s.name}</Type></b><em><Type>{item.group}</Type></em></div>
                <p><Type>{item.measure}</Type></p>
              </div>
              {!swapped&&<strong className="order-action"><Type>{item.action}</Type></strong>}

            </button>
          })}
        </div>
      </div>
    </div>
    <div className="order-bottom">
      {swapped?<><p><Type>{c.moveNote}</Type></p>
        {proof&&<button onClick={()=>show({type:'task',id:proof.id})}><Type>{c.trial?'看当时的回单':'看相关行动'}</Type></button>}</>:
        <p><Type>{switchWhen}</Type></p>}
    </div>
  </section>
}
export function CouncilCase({q,turn,answer}:{q:Inquiry,turn?:Turn,answer:React.ReactNode}){
  const {b,show,go,toast}=useDesk()
  const c=useMemo(()=>council(b,q.plan.compare),[b,q])
  const [picked,pick]=useState('')
  const choice=c.order.includes(picked)?picked:c.order[0]
  const i=c.order.indexOf(choice)
  const live=c.rows[i]
  const stale=!!turn&&turn.basedOn!==answerTag(b,turn.plan??q.plan)
  const select=(id:string)=>{
    pick(id)
    materialSound.cue('sheet',c.order.indexOf(id))
    if(innerWidth<=880)requestAnimationFrame(()=>document.querySelector('.council-focus')?.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'}))
  }
  const print=()=>{saveMinutes(b,c,q,turn,stale);toast('已生成离线会商单')}
  return <div className="page wrap council-page enter">
    <div className="case-back row spread">
      <Back label="全部研判" action={()=>go('cases')}/>
      <div className="case-meta row wrapline"><span><Type>{b.area} · 跨产业</Type></span><i/><span><Type>{c.rows.length} 个产业</Type></span></div>
      <div className="row case-tools">
        <Button kind="link" size="sm" icon={<History size={15}/>} onClick={()=>show({type:'history',inquiry:q.id})}>经办记录</Button>
        <Button kind="border" size="sm" icon={<Download size={15}/>} onClick={print}>保存会商单</Button>
      </div>
    </div>
    <div className="detail-intro"><h1><Type>{turn?.q??q.question}</Type></h1></div>
    <div className="council-grid">
      <Ranking c={c} choice={choice} choose={select}/>
      <Decision item={live} place={i}/>
    </div>
    <section className="paper case-answer council-answer">
      <div className="row spread"><h2><Type>{stale?'上次会商意见':'会商意见'}</Type></h2>
        <button onClick={()=>show({type:'ask',initial:turn?.q??q.question,auto:true,inquiry:q.id})}><RotateCcw size={14}/><Type>按原问题再问</Type></button>
      </div>
      {answer}
      {q.turns.length>1&&<details className="council-sources">
        <summary><BookOpenText size={15}/><Type>历次会商</Type><ChevronDown size={14}/></summary>
        {q.turns.toReversed().map(t=><button key={t.id} onClick={()=>go('cases',q.id,t.id)}>{mmdd(t.at)} {time(t.at)}<Type>{t.q}</Type></button>)}
      </details>}
    </section>
    <AskBar inquiry={q.id} placeholder="追问某个产业，或换个目标再比较…"/>
  </div>
}
