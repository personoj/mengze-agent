import { memo, useLayoutEffect, useRef } from 'react'
import type { Archetype } from '../../shared/study.ts'
import { stages, stageLine } from '../../shared/field.ts'
import type {Stage} from '../../shared/field.ts'
import { Type } from '../Type.tsx'
import {drawCounty} from './valley.ts'
import './valley.css'

function Barge(){
  return <g className="section-boat">
    <path fill="none" d="M-110 3 Q-44 -3 -11 .1L88 0M-58 7L64 2M6 6L74 2" stroke="#fffce5" strokeWidth="1.4" opacity=".76"/>
    <ellipse cx="42" cy="3" rx="43" ry="2" fill="#34625060"/>
    <path fill="#974c29" d="M-5 -6H63L82 -9L76 -1L71 1H2Z"/>
    <path fill="#23483f" d="M-6 -7H61L83 -10L79 -5L-3 -3Z"/>
    <path d="M-6 -7H61L83 -10" fill="none" stroke="#efb26b" strokeWidth="1.15"/>
    <rect x="0" y="-12" width="17" height="4.8" fill="#e6dcb9"/>
    <rect x="2" y="-16" width="11" height="4.5" fill="#f4f1d6"/>
    <path d="M3 -14.4H11M1 -16.5H15M9 -17V-22L10 -22" fill="none" stroke="#355451" strokeWidth="1.15"/>
    <path d="M10 -22L14 -21L10 -20" fill="#d55c38"/>
    {['#52877c','#3f665d','#b76539','#477377'].map((col,i)=><g key={i} transform={'translate('+(19+i*11.8)+' -13.3)'}>
      <rect width="11.5" height="6" fill={col}/><path d="M0 .4H11" stroke="#fff6cb" opacity=".55" strokeWidth=".7"/>
      <path d="M2 1V6M4 1V6M6 1V6M8 1V6M10 1V6" stroke="#10251b55" strokeWidth=".7"/>
    </g>)}
    <path stroke="#fcf4d1" d="M72 -9L73 -13H75" fill="none" strokeWidth=".8"/>
    <path stroke="#fffce3" d="M-16 1h34M46 1.3h26M11 4H56" opacity=".8"/>
  </g>
}
function Lorry({index}:{index:number}){
  return <g className={'section-lorry l'+index}>
    <rect width="17" height="7.8" y="-10" rx=".8" fill={index%2?'#df833e':'#f4efde'}/>
    <path d="M17 -8h4l3 3v3h-7Z" fill={index%2?'#f0e9c7':'#267d76'}/>
    <path d="M18 -7.1h2.8l1.9 2.4H18Z" fill="#244345"/>
    <path d="M1 -2h23" stroke="#36433f" strokeWidth="1.7"/>
    <path d="M1 -9.5H16" stroke="#fffbdf" strokeWidth=".8"/>
    {[3,7,20].map(n=><circle key={n} cx={n} cy="-1.3" r="1.65" fill="#1e3737"/>)}
  </g>
}
function Swifts(){
  return <g className="section-birds">
    {[[-27,7,.64],[-17,-4,.83],[0,0,1],[-13,11,.5],[14,-6,.7],[-39,1,.4]].map(([x,y,k],i)=><g transform={`translate(${x} ${y}) scale(${k})`} key={i}>
      <path className={'swift swift-'+i} fill="#366055" d="M-6 -2Q-2 -.5 -.2 0Q2 -2 6 -1.4Q2 -.8 0 1.45Q-2.5 .5 -6 -2Z"/>
    </g>)}
  </g>
}
export const Landscape=memo(function Landscape({area,kind}:{area:string,kind:Archetype}){
  const base=useRef<HTMLCanvasElement>(null)
  useLayoutEffect(()=>{if(base.current)drawCounty(base.current,area,kind)},[area,kind])
  return <div className="valley-paint" key={area+kind} aria-hidden="true">
    <canvas ref={base}/>
    <svg viewBox="0 0 1000 238" preserveAspectRatio="none">
      <Barge/><Lorry index={0}/><Lorry index={1}/><Swifts/>
      {kind==='共生型'&&<Lorry index={2}/>}
      {kind==='过流型'&&<g className="site-load"><path stroke="#405653" strokeWidth=".7" d="M485 68v6l-7 4M485 74l8 4"/><rect x="476" y="77" width="19" height="3.9" fill="#c78044"/></g>}
    </svg>
  </div>
})

export function Valley({area,kind,stage,choose}:{area:string,kind:Archetype,stage:Stage,choose:(s:Stage)=>void}){
  return <div className="valley">
    <div className="valley-frame">
      <Landscape area={area} kind={kind}/>
      <div className="valley-focus" style={{transform:'translateX('+100*stages.indexOf(stage)+'%)'}}/>
      <div className="valley-areas">
        {stages.map(s=><button key={s} onClick={()=>choose(s)} tabIndex={-1} aria-hidden="true" title={stageLine[s]}/>)}
      </div>
      <div className="valley-caption">机制示意</div>
    </div>
    <div className="section-choices" aria-label="选择调查环节">
      {stages.map((s,i)=><button key={s} onClick={()=>choose(s)} className={s===stage?'on':''} aria-pressed={s===stage}>
        <b><Type>{s}</Type></b><span><Type>{stageLine[s]}</Type></span></button>)}
      <i className="valley-indicator" style={{transform:'translateX('+100*stages.indexOf(stage)+'%)'}}/>
    </div>
  </div>
}
