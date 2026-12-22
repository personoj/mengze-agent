import {memo,useEffect,useId,useMemo,useRef,useState} from 'react'
import {Boxes} from 'lucide-react'
import {useDesk} from '../store.tsx'
import type {Assessment} from '../../shared/analysis.ts'
import {num} from '../../shared/format.ts'
import {seed} from './bank.ts'
import {Type} from '../Type.tsx'
import './river.css'

function FerryVan({back=false,tone='#216964'}:{back?:boolean,tone?:string}){
  return <g transform={back?'scale(-.85 .85)':'scale(1 1)'}>
    <ellipse cx="0" cy="-.2" rx="20.4" ry="2.8" fill="#2b483156"/>
    <path fill="#41544b" d="M-18 -3L-13 -5H18L15 -.8H-17Z"/>
    <path fill="#b6ba9f" d="M-17 -12H6V-2H-17Z"/>
    <path fill={tone} d="M-16 -11.5H5V-4H-16Z"/>
    <path fill="#fff9e6" d="M-17 -12L-14 -15H9L6 -12Z"/>
    <path fill="#94afa0" d="M6 -12L9 -15V-6L6 -3Z"/>
    <path d="M-15 -10H4M-13 -7H1" stroke="#ebf2d9" strokeWidth=".64" strokeLinecap="round" opacity=".75"/>
    <path fill="#f5eac9" d="M7 -10H13L17 -6V-2H7Z"/>
    <path fill="#fef8d9" d="M7 -10L10 -12.5H15L13 -10Z"/>
    <path d="M13 -10L15 -12.5L19 -7.3L17 -5Z" fill="#325e62"/>
    <path d="M9 -9H12L14 -6H9Z" fill="#255558"/>
    <path d="M17 -5L19 -7.3V-5L17 -2Z" fill="#c38c52"/>
    <rect x="15.4" y="-4" width="2.1" height="1.1" fill="#fffdc3"/>
    {[-14,-10,12].map(k=><g key={k}><circle cx={k} cy="-1.7" r="2.15" fill="#293b36"/><circle cx={k} cy="-1.7" r=".95" fill="#b3b3a2"/></g>)}
  </g>
}
const Flow=memo(function Flow({activity}:{activity:boolean}){
  const uid=useId().replace(/[^a-z0-9]/gi,'')+'r'
  const glints=useMemo(()=>{
    const r=seed(300805)
    const channels=[[860,409,56,15],[832,505,95,33],[1115,551,67,32],[1242,544,102,37],[1182,622,100,27],[1055,368,65,16],[1472,559,70,18],[1292,307,80,11]]
    return channels.map(([x,y,w,h],i)=>Array.from({length:8},(_,j)=>{
      const X=x+.98*(r()*2-1)*w,Y=y+(.95*r()*2-1)*h,l=r()**2*19+1.6
      return <path d={'M'+X+' '+Y+'q'+l/2+' '+(.97*r()+.42)+' '+l+' '+r()} key={i+'-'+j} strokeWidth={r()*1.4+.69} opacity={r()*.62+.27}/>
    }))
  },[])
  return <svg className="surface-flow" width="2032" height="774" viewBox="0 0 2032 774" aria-hidden="true">
    <defs>
      <clipPath id={uid+'bridge'}><path d="M1270 416L1302 433L1316 434L1319 460C1516 508 1626 513 1824 586L1835 544L1590 470L1316 409L1270 398Z"/></clipPath>
      <linearGradient id={uid+'lumen'}>
        <stop stopColor="#fff6bd" stopOpacity="0"/><stop offset=".5" stopColor="#fff8db" stopOpacity=".52"/><stop offset="1" stopColor="white" stopOpacity="0"/>
      </linearGradient>
    </defs>
    <g stroke="#ffffe5" strokeLinecap="round" fill="none">
      {glints.map((set,i)=><g className="water-broken" key={i} style={{animationDelay:-(i*2.7426)+'s',animationDuration:(i%4*.64+4.11)+'s'}}>{set}</g>)}
    </g>
    <g className="trails" fill="none" stroke="white" opacity=".6" strokeLinecap="round">
      <path d="M648 467 Q720 491 908 536" strokeWidth="1.5" strokeDasharray="2 9 12 3 19 33 35 20 15 8"/>
      <path d="M709 456 Q784 503 917 527" strokeWidth="2.1" strokeDasharray="3 17 27 44 3 15 28 22"/>
      <path d="M705 483 Q793 519 904 542" strokeWidth="2.1" strokeDasharray="3 17 17 12 2 15 28 22"/>
      <path d="M1041 564 q13 4 22 -1m-18 5q15 1 26 -3" strokeWidth="1.7" strokeDasharray="5 7 9"/>
    </g>
    {activity&&<g clipPath={'url(#'+uid+'bridge)'}>
      <g>
        <animateMotion dur="19.2s" begin="-4.1s" repeatCount="indefinite" rotate="auto"
          path="M1278 441C1470 485 1617 498 1846 589" keyPoints="0;1;1" keyTimes="0;.57;1" calcMode="linear"/>
        <FerryVan tone="#1a7265"/>
      </g>
      <g>
        <animateMotion dur="16.4s" begin="-13.8s" repeatCount="indefinite" rotate="auto-reverse"
          path="M1859 584C1620 494 1461 476 1278 434" keyPoints="0;1;1" keyTimes="0;.62;1" calcMode="linear"/>
        <FerryVan tone="#bf6729" back/>
      </g>
    </g>}
  </svg>
})

const points=[[997,541],[1176,278],[1844,204],[1922,313]] as const
function Visits({a}:{a:Assessment}){
  const rows=(a.slow.length?a.slow.map(r=>r.org):a.local).slice(0,4)
  return <svg viewBox="0 0 2032 774" className="river-connections" aria-hidden="true">
    {rows.map((org,i)=>{
      const [x,y]=points[i],left=x<1542
      const d=`M${x} ${y} Q${(x+1542)/2+(left?14:-10)} ${Math.min(y,340)-Math.abs(1542-x)*.32-33} 1542 346`
      return <g key={org.id} style={{animationDelay:(i*.08)+'s'}}>
        <path d={d} pathLength="1" fill="none" stroke="#f8fff5" strokeOpacity=".8" strokeWidth="5"/>
        <path d={d} pathLength="1" fill="none" stroke="#1b6a57" strokeWidth="1.8"/>
        <circle cx={x} cy={y} r="6" fill="#156553" stroke="#fafbf4" strokeWidth="3"/>
        <circle r="4.4" fill="#f4c46a" stroke="#ffffe3" strokeWidth="1.8"><animateMotion path={d} dur={(i*.38+2.82)+'s'} repeatCount="indefinite" begin={i*.3+'s'}/></circle>
      </g>
    })}
  </svg>
}
export function HomeRiver({a}:{a:Assessment}){
  const {go,panel}=useDesk()
  const [hover,setHover]=useState(false)
  const [seen,setSeen]=useState(true)
  const el=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const box=el.current
    if(!box)return
    const observer=new IntersectionObserver(items=>setSeen(items.some(e=>e.isIntersecting)))
    observer.observe(box)
    return()=>observer.disconnect()
  },[])
  const visible=seen&&!panel
  const eligible=a.orgs.length>1&&a.local.length>0
  const signal=a.purchase?.orders?.latest?'累计 '+a.purchase.orders.amount:a.purchase?.n!=null?a.purchase.n===0?'首单待查':'首单 '+num(a.purchase.n)+' '+a.s.unit:a.pilot?'跟进试单':a.impact?'试单 '+num(a.result?.outcome?.days)+' 天':a.slow.length?a.slow.length+' 家在等'+a.s.process:a.local.length+' 家本地企业'
  return <div ref={el} className={'river-cover'+(hover?' hover':'')+(visible?' active':'')}>
    <div className="landscape" role="img" aria-label="河畔产业园插画">
      <div className="river-position">
        <div className="river-art"/>
        <Flow activity={visible&&!matchMedia('(prefers-reduced-motion: reduce)').matches}/>
      </div>
    </div>
    {eligible&&<div className="river-position river-entry">
      {hover&&visible&&<Visits a={a}/>}
      <button className="river-pin" onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocus={()=>setHover(true)} onBlur={()=>setHover(false)} onClick={()=>go('files',a.s.id,'atlas')} aria-label={'看'+a.s.name+'的产业联系'}>
        <div className="pin-shell"><span className="pin-bead"/><span className="pin-stem"/>
          <div className="pin-plate">
            <div className="pin-line"><Boxes size={14} strokeWidth={1.75}/><Type>产业联系</Type></div>
            <div className="pin-caption"><span>{a.s.name}　·　{signal}</span></div>
          </div>
        </div>
      </button>
    </div>}
  </div>
}
