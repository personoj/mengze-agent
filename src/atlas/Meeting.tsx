import {useEffect,useMemo,useRef,useState} from 'react'
import { Expand, MapPin, Quote, Waypoints } from 'lucide-react'
import type {Assessment} from '../../shared/analysis.ts'
import {mmdd,num} from '../../shared/format.ts'
import type {Pick} from '../strategy/Window.tsx'
import {useDesk} from '../store.tsx'
import {Type} from '../Type.tsx'
import {FactReplay} from '../Replay.tsx'
import {preparePress} from '../press/prepare.ts'
import {snapshot} from './snapshot.ts'
import {diagram} from './plan.ts'
import type {Anchor,Viewport} from './engine.ts'
import {channels,Channels} from './Channels.tsx'
import {Confluence, actorIndex} from '../model/Confluence.tsx'
import {ProductMark} from '../model/ProductMark.tsx'
import {materialSound} from '../sounds.tsx'
import './meeting.css'

export function Meeting({a,link}:{a:Assessment,link:Pick}){
  const {b,go,show}=useDesk()
  const [plain,setPlain]=useState(false)
  const [finished,ready]=useState(false)
  const [failed,fail]=useState(false)
  const [points,position]=useState<Anchor[]>([])
  const {hover,peek,selected:picked}=link
  const hint=!!(a.provider&&picked===a.provider.id)
  const data=useMemo(()=>diagram(a),[a.s.id,b.id,b.rev])
  const evidence=a.slow.map(w=>b.facts.find(f=>w.refs.includes(f.id)&&f.metric==='lead'))
  const fresh=evidence.filter(f=>f?.interview).sort((x,y)=>y!.createdAt.localeCompare(x!.createdAt))[0]
  const actor=a.slow.find(w=>w.org.id===picked)??a.slow[0]
  const quote=evidence.find(f=>f?.org===actor?.org.id)
  const shown=hover||actor?.org.id
  const live=channels(a,'wait',data)
  const eligible=a.slow.length>1&&a.slow.length<=3&&!!a.provider&&a.slow.every(w=>data.lots.some(l=>l.id===w.org.id))
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>preparePress(a),[data])
  useEffect(()=>{
    const el=ref.current
    if(!eligible||!el)return
    let retired=false
    void snapshot(data).then(({image,points})=>{
      if(retired)return
      el.width=image.width;el.height=image.height
      el.getContext('2d')!.drawImage(image,0,0)
      position(points);ready(true)
    }).catch(()=>{if(!retired)fail(true)})
    return()=>{retired=true}
  },[data,eligible])
  const select=(id:string)=>{
    materialSound.cue('choose')
    link.choose(id)
  }
  const map=finished&&!failed&&!plain
  return <>
    <div className="meeting-kicker">
      <div className="kicker row"><span className="pulse"/><Type>企业共性问题</Type></div>
      <div className="meeting-switch">
        {finished&&!failed&&<button onClick={()=>setPlain(!plain)}>{plain?<MapPin size={14}/>:<Waypoints size={14}/>}{plain?'园区图':'看简图'}</button>}
        <button onClick={()=>go('files',a.s.id,'atlas',picked)}>产业联系</button>
      </div>
    </div>
    <h2><Type>{a.slow.length} 家企业都在等{a.s.process}</Type></h2>
    <p><Type>{a.s.process}平均需要 {num(a.waitAvg)} 天，企业期望 {num(a.targetAvg)} 天。{a.readiness?'本地还有闲置机时，值得先试一次。':a.capacityShortfall?'现有机时排不下全部试单。':'先核实本地能调配的机时。'}</Type></p>
    <div className={'meeting-scene '+(map?'present':'')}>
      {eligible&&<div className="meeting-viewport atlas-frame">
        <canvas ref={ref} aria-label={a.s.name+'企业反馈与本地服务方示意'}/>
        {map&&<>
          <Channels compact routes={live} selected={hover||(hint?a.provider?.id:shown)} anchors={points} lens="wait" added={fresh?.org}/>
          <div className="meeting-names">{points.map(pt=>{
            const local=a.slow.find(r=>r.org.id===pt.id)
            const provider=a.provider?.id===pt.id
            if(!local&&!provider)return null
            const focus=hover?hover===pt.id:hint?provider:shown===pt.id
            const title=(local?.org??a.provider)?.name
            const val=provider?num(a.slots.n)+' 小时':num(local!.current)+' 天'
            return <button key={pt.id} aria-label={title+'，'+val} onClick={()=>select(pt.id)}
              onPointerEnter={e=>{if(e.pointerType==='mouse')peek(pt.id)}} onPointerLeave={()=>peek('')}
              className={'meeting-pin '+(provider?'receiver ':'')+(focus?'chosen':'')+(fresh?.org===pt.id?' new-pin':'')}
              style={{left:pt.x+'%',top:Math.max(innerWidth<=620?19:16.5,pt.tip+4)+'%'}}>
              <b><Type>{title}</Type></b><span><Type>{val}</Type></span>
            </button>
          })}</div>
          <button className="meeting-more" onClick={()=>go('files',a.s.id,'atlas',picked)}><Expand size={13}/>放大</button>
          <div className="meeting-key"><span/><Type>拟匹配{a.s.process}需求</Type></div>
        </>}
      </div>}
      {!map&&(!eligible||failed||plain?<div className="meeting-line"><Confluence a={a} link={link}/></div>:
        <div className="waiting-land"><div className="ready-stage"><MapPin size={19}/>{a.slow.map(w=>w.org.name).join('　·　')}</div></div>)}
      {eligible&&!failed&&!plain&&<div className="meeting-voice">
        {hint?<div className="testimony">
          <Quote size={17}/><div className="flex1"><p><Type>{a.slots.fact?.quote||a.provider?.about}</Type></p>
          <div className="row"><button onClick={()=>go('files',a.provider!.id)}>{a.provider?.name} · 服务能力 </button></div></div>
        </div>:quote&&<div key={quote.id} className="testimony">
          <ProductMark sector={a.s} index={actorIndex(a,quote.org)} size={33}/>
          <div className="flex1"><p><Type>{quote.quote}</Type></p>
            <div className="row wrapline"><button onClick={()=>show({type:'evidence',id:quote.id})}><Type>{actor.org.name} · {mmdd(quote.date)} {quote.interview?'模拟回访':quote.origin}</Type></button><FactReplay f={quote}/></div>
          </div>
        </div>}
      </div>}
    </div>
  </>
}
