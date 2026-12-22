import { useState, useId } from 'react'
import { ArrowRight, ChevronDown, Quote } from 'lucide-react'
import type { Assessment } from '../../shared/analysis.ts'
import { mmdd, num } from '../../shared/format.ts'
import {Delay} from '../strategy/Delay.tsx'
import type {Pick} from '../strategy/Window.tsx'
import { useDesk } from '../store.tsx'
import { FactReplay } from '../Replay.tsx'
import { Type } from '../Type.tsx'
import { ProductMark } from './ProductMark.tsx'
import { Garden } from './Garden.tsx'
import { stockShape } from './Stock.tsx'
import './confluence.css'

export function actorIndex(a:Assessment,key:string){
  const o=a.local.findIndex(x=>x.id===key)
  return stockShape(a.s)==='freight'?3:Math.max(o,0)
}
export function Confluence({a,link}:{a:Assessment,link?:Pick}){
  const {b,show,go}=useDesk()
  const uid=useId().replace(/[^a-zA-Z0-9]/g,'')+'flow'
  const n=a.slow.length
  const [stored,set]=useState<string>(a.slow[0]?.org.id)
  const [pointer,setPointer]=useState<string>()
  const picked=link?.selected??stored,choose=link?.choose??set,peek=link?.hover??pointer,setPeek=link?.peek??setPointer
  const [more,setMore]=useState(false)
  const rows=more?a.slow:a.slow.slice(0,4)
  const selected=a.slow.find(w=>w.org.id===picked)??a.slow[0]
  const f=b.facts.find(row=>row.id===selected.refs[0])
  const active=peek??selected?.org.id
  const highlighted=rows.find(x=>x.org.id===active)??selected
  const h=Math.max(220,rows.length*80),y=h/2
  return <div className="confluence">
    <div className="flow-map" style={{minHeight:h}}>
      <div className="firm-ports">{rows.map((w,i)=>{
        const key=w.org.id
        return <button key={key} className={'firm-port '+(key===active?'selected':'')} aria-pressed={key===picked}
            onMouseEnter={()=>setPeek(key)} onMouseLeave={()=>setPeek(undefined)} onClick={()=>choose(key)} style={{animationDelay:i*.09+'s'}}>
          <ProductMark sector={a.s} index={actorIndex(a,key)} size={40}/>
          <span><b><Type>{w.org.name}</Type></b><span><strong>{num(w.current)} 天</strong><ArrowRight size={12}/>期望 {num(w.target)} 天</span></span>
          <i/>
        </button>
      })}</div>
      <svg className="confluence-river" viewBox={'0 0 280 '+h} preserveAspectRatio="none" style={{height:h}} aria-hidden="true">
        <defs><linearGradient id={uid}><stop stopColor="#d99552"/><stop offset=".45" stopColor="#77ac91"/><stop offset="1" stopColor="#078372"/></linearGradient></defs>
        {rows.map((w,i)=>{
          const start=(i+.5)*h/rows.length
          const path=`M0 ${start} C83 ${start} 54 ${y} 149 ${y} Q208 ${y} 266 ${y-9}`
          const on=active===w.org.id
          return <g key={w.org.id} className={'draw-branch '+(on?'active':'')}>
            <path d={path} stroke="#d1e3d5" opacity=".57" fill="none" strokeWidth={on?10:6}/>
            <path d={path} stroke={'url(#'+uid+')'} fill="none" strokeWidth={on?2.7:1.7} pathLength={1} className="filament" style={{animationDelay:(i*.12+.16)+'s'}}/>
            <circle r={on?4.4:3.1} fill={on?'#146d59':'#83ad8e'} stroke="#fffdf1" strokeWidth="1.4"><animateMotion dur={(3+.22*i)+'s'} begin={-1.33*i+'s'} path={path} repeatCount="indefinite"/></circle>
          </g>
        })}
      </svg>
      <div className="confluence-center"><Delay row={highlighted} process={a.s.process}/></div>
      <button className="works" onClick={()=>a.provider?go('files',a.provider.id):show({type:'org',sid:a.s.id})}>
        <Garden sector={a.s} working={!!a.pilot} delivered={a.pilot?rows.length:0}/>
        <span className="works-label"><strong><Type>{a.provider?.name||'待核服务方'}</Type></strong></span>
        <span className="works-info"><Type>{a.slots.n==null?'机时待查':'每月可调配 '+num(a.slots.n)+' 小时'}</Type></span>
      </button>
    </div>
    {n>4&&<button className="more-firms" onClick={()=>setMore(!more)}>{more?'收起':'还有 '+(n-4)+' 家企业'}<ChevronDown size={14}/></button>}
    {f&&<div key={f.id} className="testimony">
      <Quote size={18}/>
      <div className="flex1">
        <p><Type>{f.quote}</Type></p>
        <div className="row wrapline"><button onClick={()=>show({type:'evidence',id:f.id})}>{selected.org.name} · {mmdd(f.date)} {f.interview?'模拟回访':f.origin} </button><FactReplay f={f}/></div>
      </div>
    </div>}
  </div>
}
