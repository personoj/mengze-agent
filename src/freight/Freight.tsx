import {useId,useLayoutEffect,useRef,useState} from 'react'
import type {CSSProperties,PointerEvent} from 'react'
import type {Industry} from '../../shared/types.ts'
import {Cast,stockShape} from '../model/Stock.tsx'
import {Lorry} from './Truck.tsx'
import {Depot} from './Depot.tsx'
import {riverside} from './riverside.ts'
import {num} from '../../shared/format.ts'
import {materialSound} from '../sounds.tsx'
import './freight.css'

type Props={
  sector:Industry,buyer:string,seller:string,region:string,quantity:number,unit:string,
  actual?:number,agreed?:number,peak?:boolean,
  adjust?:(days:number)=>void,replay?:number,compact?:boolean
}
const origin=226,length=559
const daysFor=(n:number)=>Math.max(2,Math.ceil(n/(n>50?10:n>16?5:n>8?2:1))*(n>50?10:n>16?5:n>8?2:1))
function motion(goal:number,instant:boolean,replay:number){
  const [x,move]=useState(origin)
  const old=useRef(origin),play=useRef(replay)
  useLayoutEffect(()=>{
    const repeat=play.current!==replay
    play.current=replay
    const start=repeat?origin:old.current,dist=goal-start
    if(instant||matchMedia('(prefers-reduced-motion: reduce)').matches||Math.abs(dist)<.46){
      old.current=goal;move(goal);return
    }
    let id=0
    const then=performance.now()
    const duration=Math.min(2100,410+Math.abs(dist)*3)
    const step=(t:number)=>{
      const f=Math.max(0,Math.min(1,(t-then)/duration))
      const k=f<.25?f*f/.375:f>.75?1-(1-f)*(1-f)/.375:(f-.125)/.75
      const current=start+dist*k
      old.current=current;move(current)
      if(f<1)id=requestAnimationFrame(step)
    }
    id=requestAnimationFrame(step)
    return ()=>cancelAnimationFrame(id)
  },[goal,instant,replay])
  return x
}

export function Freight({sector,buyer,seller,region,quantity,unit,actual,agreed,adjust,replay=0,compact=false,peak=false}:Props){
  const tag='stage'+useId().replace(/[^a-zA-Z0-9]/g,'')
  const bg=useRef<HTMLCanvasElement>(null)
  const ticket=quantity>0
  const timed=ticket&&actual!=null&&agreed!=null&&agreed>0&&actual>0
  const max=timed?daysFor(Math.max(agreed*2,actual)):20
  const scale=(day:number)=>origin+day*length/max
  const target=timed?scale(agreed):545
  const end=timed?scale(actual):ticket?origin+56:origin
  const [gripped,set]=useState(false)
  const held=useRef<{off:number,x:number,base:number,last:number}|undefined>(undefined)
  const front=motion(end,gripped,replay)
  const late=timed&&front>target+.41
  const color=late?'#ad4d28':'#136550'
  const complete=Math.abs(front-end)<.5
  const meter=complete?num(actual):num(Math.max(0,Math.round((front-origin)/length*max)))
  const divisions=max<=28?max:max%10===0?10:8
  useLayoutEffect(()=>{if(bg.current)riverside(bg.current,region)},[region])
  const xAt=(e:PointerEvent<SVGSVGElement>)=>(e.clientX-e.currentTarget.getBoundingClientRect().left)/e.currentTarget.getBoundingClientRect().width*840
  function down(e:PointerEvent<SVGSVGElement>){
    if(!adjust||!timed||!e.isPrimary||e.button>0)return
    const x=xAt(e)
    const rect=e.currentTarget.getBoundingClientRect()
    const y=(e.clientY-rect.top)*328/rect.height
    const body=y<245&&y>126&&x>=front-194&&x<front+19
    const overTag=y>=244&&Math.abs(x-front)<43
    if(!body&&y<242)return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    set(true)
    held.current={x,off:body||overTag?x-front:0,base:max,last:actual}
    if(!body&&!overTag)drag(e)
  }
  function drag(e:PointerEvent<SVGSVGElement>){
    const pt=held.current
    if(!pt||!e.isPrimary||!adjust)return
    const n=Math.max(1,Math.min(pt.base,Math.round((xAt(e)-pt.off-origin)*pt.base/length)))
    if(pt.last!==n){
      materialSound.cue(n===agreed?'gate':'choose',n%4)
      pt.last=n;adjust(n)
    }
  }
  const up=(e:PointerEvent<SVGSVGElement>)=>{
    if(!e.isPrimary)return
    if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)
    held.current=undefined;set(false)
  }
  return <div className={'freight-scene '+(timed?'timed':ticket?'new-order':'no-purchase')+(gripped?' held':'')+(adjust?' adjust':'')+(compact?' small':'')}>
    <canvas ref={bg} aria-hidden="true"/>
    <svg viewBox="0 0 840 328" fill="none" role={adjust&&timed?'slider':'img'}
      aria-label={adjust&&timed?'拖动车头修改实际签收天数':timed?'本单大货：约定 '+num(agreed)+' 天，实际 '+num(actual)+' 天':ticket?'采购已核，交期跟踪中':'本次没有新增订单'}
      aria-valuemin={adjust&&timed?1:undefined} aria-valuemax={adjust&&timed?max:undefined} aria-valuenow={adjust&&timed?actual:undefined}
      tabIndex={adjust&&timed?0:undefined} onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up}
      onKeyDown={e=>{
        if(!adjust||!timed||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return
        e.preventDefault()
        adjust(e.key==='Home'?1:e.key==='End'?max:Math.max(1,Math.min(max,actual+(e.key==='ArrowLeft'?-1:1))))
      }}>
      <Cast id={tag} shape={stockShape(sector)} sector={sector}/>
      <Depot id={tag} name={seller} empty={!ticket}/>
      <g className="flight" stroke="#38705b" strokeLinecap="round" strokeWidth="1.65">
        <path d="M270 47Q275 45 280 50Q284 44 290 45M306 38Q310 36 313 40Q316 35 320 36M293 58Q297 55 301 59Q304 55 309 55"/>
      </g>
      {timed?<g transform={'translate('+target+' 0)'}>
        <path d="M0 87V232" stroke="#776038" strokeWidth="5.55"/>
        <path d="M-1.32 87V226" stroke="#f7d48b" strokeWidth="1.86"/>
        <circle cy="93" r="13" fill={late?'#ce6535':'#527b43'} stroke="#e7e1c7" strokeWidth="2"/>
        <circle cy="93" r="6.55" fill={late?'#ffd48a':'#fff2b1'}/>
        <rect x="-76" y="28" width="152" height="49" rx="8" fill="#4f4027" opacity=".16"/>
        <rect x="-76" y="24" width="152" height="49" rx="8" fill={late?'#91421d':'#20584a'} stroke="#f8ffeb" strokeWidth="2"/>
        <rect x="-71" y="29" width="142" height="39" rx="4.5" stroke="#fffde2" opacity=".49"/>
        <text y="56" textAnchor="middle" fontSize="22" fontWeight="650" fill="#ffffeb">约定 {num(agreed)} 天</text>
        <path d="M0 229V266" stroke={late?'#9d3822':'#6a5027'} strokeWidth="2.8" strokeDasharray="5 4"/>
      </g>:<g className="parked-label">
        <rect x="517" y="95" width="277" height="79" rx="8" fill="#374637" opacity=".18"/>
        {[543,764].map(x=><g key={x}><rect x={x} y="165" width="7" height="30" fill="#4c665e"/><path d={'M'+(x+2)+' 165v30'} stroke="#ccd5ba" strokeWidth="2"/></g>)}
        <rect x="515" y="89" width="277" height="79" rx="8" fill="#17594c" stroke="#fffae6" strokeWidth="2.6"/>
        <rect x="521" y="95" width="265" height="67" rx="4" stroke="#acc49c" strokeWidth=".97"/>
        <text x="650" y="121" textAnchor="middle" fill="#fff8e1" fontWeight="620" fontSize="21">{buyer.slice(0,8)}</text>
        <text x="650" y="149" textAnchor="middle" fill="#e9e8c6" fontSize="17">{ticket?'已下单 · 签收待核':'尚无新增订单'}</text>
      </g>}
      <g transform={'translate('+(front-196)+' '+(137+(timed&&!complete?.55*Math.sin(front/17):0))+')'} style={{'--wheel':(front*3.78).toFixed(1)+'deg'} as CSSProperties}>
        <Lorry tag={tag} full={ticket} label={buyer} seal={timed} unitName={unit}/>
        {adjust&&timed&&<rect x="0" y="12" width="197" height="99" fill="transparent" className="vehicle-grip"/>}
      </g>
      {timed?<g>
        <text x="28" y="301" fontSize="19" fill="#376252" fontWeight="600">{peak?'旺季':'常规期'} · 大货</text>
        <path d="M179 283v30" stroke="#aca78e"/>
        <rect x={origin} y="261" width={length} height="9" fill="#626f5e" rx="2"/>
        <rect x={origin} y="260.5" width={Math.max(0,Math.min(target,front)-origin)} height="10" fill="#17856a"/>
        {late&&<rect x={target} y="260.5" width={front-target} height="10" fill="#be4c24"/>}
        {Array.from({length:divisions+1},(_,i)=>{
          const v=origin+i/divisions*length
          const major=i===0||i===divisions||i%(divisions>13?5:2)===0
          return <g key={i}>
            <path d={'M'+v+' 270v'+(major?13:7)} stroke="#75867b" strokeWidth={major?1.64:1.1}/>
            {major&&Math.abs(v-front)>61&&<text x={v} y="308" fill="#657369" fontSize="17.8" fontWeight="560" textAnchor="middle">{i===0?'下单':num(i*max/divisions)}</text>}
          </g>
        })}
        <g transform={'translate('+front+' 0)'} className="vehicle-grip">
          <path d="M-5 245H5L0 259Z" fill="#fff7d9" stroke={color} strokeWidth="2.5"/>
          <circle cy="265" r="8" fill={color} stroke="#fffcdf" strokeWidth="3.1"/>
          <rect x="-49" y="278" height="41" width="98" rx="8" fill={color}/>
          <text x="0" y="306" textAnchor="middle" fill="white" fontWeight="630" fontSize="22">{meter} 天</text>
        </g>
        {adjust&&<rect x="194" y="245" width="644" height="82" fill="transparent" className="track-input"/>}
      </g>:<g>
        <text x="29" y="307" fill="#36534a" fontSize="21" fontWeight="560">{seller.slice(0,8)}　发货方</text>
        <path d="M309 298H526M514 290L526 298L514 306" stroke="#65826a" strokeWidth="2.06" strokeDasharray={ticket?undefined:'6 5'}/>
        <text x="807" y="307" fill="#175d4a" fontSize="22" fontWeight="620" textAnchor="end">{ticket?'本地下单 '+num(quantity,3)+' '+unit:'核对采购条件'}</text>
      </g>}
    </svg>
  </div>
}
