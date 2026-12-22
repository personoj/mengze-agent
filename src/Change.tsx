import { Studio } from './model/Studio.tsx'
import { Type } from './Type.tsx'
import { useEffect, useState } from 'react'
import { ArrowRight, Check, Quote, RefreshCcw, Undo2, Waypoints, X } from 'lucide-react'
import type { Version } from '../shared/types.ts'
import { assess, diagnose } from '../shared/analysis.ts'
import { displayValue, label, mmdd, num, pct, time } from '../shared/format.ts'
import { Button, Badge, IconButton, Mark, Sources } from './ui.tsx'
import { useDesk } from './store.tsx'
import './change.css'

export function LoadMeter({load,rate,prior,full=false,caption='订单覆盖率'}:{load:number|null,rate:number|null,prior?:number|null,full?:boolean,caption?:string}){
  const [played,setPlayed]=useState(false)
  useEffect(()=>{const t=setTimeout(()=>setPlayed(true),240);return()=>clearTimeout(t)},[load,prior])
  const max=Math.max(100,load??0,prior??0)
  const position=(x:number)=>Math.min(100,Math.max(0,100*x/max))+'%'
  const current=prior!=null&&!played?prior:load
  const lost=prior!=null&&load!=null&&prior>load
  const below=load!=null&&rate!=null&&load<rate
  return <div className={'load-meter'+(full?' full':'')+(below?' below':'')}>
    <div className="meter-top"><span><Type>{caption}</Type></span>
      <div>{prior!=null&&prior!==load&&<><del>{pct(prior)}</del><ArrowRight size={20}/></>}<b><Type>{pct(load,rate)}</Type></b></div>
    </div>
    <div className="meter-track">
      {lost&&<div className="lost-load" style={{width:position(prior)}}/>}
      <i style={{width:position(current??0)}}/>
      {rate!=null&&<span className="load-gate" style={{left:position(rate)}}/>}
    </div>
    <div className="meter-under"><span>0</span>{rate!=null&&<span className="gate-text" style={{left:position(Math.max(max*.19,Math.min(max*.8,rate)))}}><Type>约谈门槛 {pct(rate)}</Type></span>}<span>{pct(max)}</span></div>
  </div>
}
export function Change({inquiry,prev,justHeard=false}:{inquiry:string,prev?:string,justHeard?:boolean}){
  const {b,go,back,show}=useDesk()
  const q=b.inquiries.find(q=>q.id===inquiry)!
  const a=assess(b,q.sid,q.plan)
  const d=diagnose(a)
  const to=q.versions.at(-1)!
  const from=q.versions.find(v=>v.id===prev)??q.versions.at(-2)
  const added=to.refs.filter(i=>!from?.refs.includes(i))
  const kept=from?.refs.filter(i=>to.refs.includes(i))??[]
  const changedFact=b.facts.findLast(f=>added.includes(f.id)&&f.metric==='open')??b.facts.findLast(f=>added.includes(f.id))
  const org=b.orgs.find(o=>o.id===changedFact?.org)
  const talk=changedFact?.interview
  const related=org&&b.facts.filter(f=>f.org===org.id&&to.refs.includes(f.id)&&kept.includes(f.id))
  const gross=related?.find(r=>r.metric==='gross')
  if(from&&changedFact&&to.volume!==from.volume&&to.capacity&&to.threshold!=null&&to.gate!=null&&from.capacity===to.capacity&&to.verdict!=='check'){
    return <Studio q={q} a={a} from={from} to={to} fact={changedFact} kept={kept} justHeard={justHeard}/>
  }
  const held=['hold','blocked','check'].includes(to.verdict)
  const revised=from&&from.verdict!==to.verdict
  const meet=a.actions.findLast(x=>x.inquiry===inquiry&&x.kind==='meet'&&['withdrawn','paused'].includes(x.status))
  const remain=kept.length?(
    a.resources.every(r=>r.rest!=null&&r.rest>=0&&r.refs.length>0&&r.refs.every(i=>kept.includes(i)))?'厂房与电力余量仍能承接该项目。':
    '其余 '+kept.length+' 条证据仍适用。'):'使用本次更新后的记录。'
  const core=changedFact&&gross&&changedFact.metric==='open'?
    <>{org?.name}的 {displayValue(gross,a.s)} 是外协总量，能转到本地的{Number(changedFact.value)<Number(gross.value)?'只有':'为'} <b>{displayValue(changedFact,a.s)}</b>。</>:null
  const shared=a.bottleneck
  const key=to.verdict==='hold'&&to.load===50&&revised?'订单只够一半，暂缓引进'+a.s.line:to.title
  const goInsight=()=>go('insight',q.sid,q.id)
  const goDetail=()=>go('cases',q.id)
  return <div className="change-card scrollable">
    <div className="change-main">
      <div className="change-meta row"><span className="version-mark"><RefreshCcw size={14}/>{revised?'研判已调整':'已重新测算'}</span><span>{mmdd(to.at)} {time(to.at)}</span><span>第 {q.versions.length} 版</span><IconButton className="push" label="关闭" onClick={back}><X size={20}/></IconButton></div>
      <h2><Type>{key}</Type></h2>
      <p>{core||to.reason}{core&&a.deficit!=null&&a.deficit>0&&<>{a.rows.length} 家合计 {num(to.volume)} {a.s.unit}，距门槛还差 {num(a.deficit)} {a.s.unit}。</>}</p>
      <LoadMeter full rate={to.gate} load={to.load} prior={from?.load}/>
    </div>
    <div className="change-bottom">
      {changedFact&&<button className="critical-quote" onClick={()=>show({type:'evidence',id:changedFact.id})}>
        <Quote size={18}/><span className="flex1"><b>{changedFact.quote}</b><small>{changedFact.source}　·　{talk?'模拟回访':changedFact.origin}　·　查看依据</small></span>
      </button>}
      <div className="diff-list">
        {revised&&from&&<div className="diff-row withdrawn"><span><Undo2 size={16}/>撤回</span><div><del>{from.title}</del>{held&&meet&&<small>{meet.title} · {meet.status==='paused'?'已暂停':'原安排已撤回'}</small>}</div></div>}
        <div className="diff-row"><span><Check size={17}/>保留</span><div>{remain}</div></div>
        <div className="diff-row new"><span><Waypoints size={17}/>下一步</span><div>{shared&&held?d.headline+'，先验证本地能否提速。':a.next+'。'}</div></div>
      </div>
      <div className="change-foot row">
        <Button kind="link" onClick={shared?goDetail:goInsight}>{shared?'查看完整研判':'查看产业观察'}</Button>
        <Button onClick={shared?goInsight:goDetail}>{shared?'查看 '+a.slow.length+' 家企业的共同难题':'继续研判'}</Button>
      </div>
    </div>
  </div>
}
