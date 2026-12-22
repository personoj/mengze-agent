import {useEffect,useRef,useState} from 'react'
import {Stock,shelfVolume} from './Stock.tsx'
import type {Assessment} from '../../shared/analysis.ts'
import {num,pct} from '../../shared/format.ts'
import {Type} from '../Type.tsx'
import {useDesk} from '../store.tsx'
import {materialSound} from '../sounds.tsx'

type Point='affected'|'fixed'|'held'
const options=['不计入','只算一半','全部计入']
export type EstimateDial={index:number,select:(n:number)=>void}
export function AdditionalOrder({a,dial}:{a:Assessment,dial?:EstimateDial}){
  const {show}=useDesk()
  const [hover,highlight]=useState<Point>()
  const [expanded,toggle]=useState(false)
  const [cells,setCells]=useState(20)
  const [local,setLocal]=useState(2)
  const choice=dial?.index??local
  const [position,setPosition]=useState(0)
  const pos=useRef(0)
  const [flash,pulse]=useState(0)
  const cap=a.cap!,gate=a.rate!,base=a.baseVolume,extra=a.supplement,u=a.s.unit
  const all=base+extra
  const resting=position===choice/2
  const amount=resting?+(base+extra*position).toFixed(6):shelfVolume(base,all,cells,cap,position)
  const gap=+(a.threshold!-amount).toFixed(6)
  const covers=pct(100*amount/cap,gate)
  useEffect(()=>{
    const start=pos.current,target=choice/2
    const at=performance.now(),duration=Math.abs(start-target)*390+205
    if(start===target||matchMedia('(prefers-reduced-motion: reduce)').matches){
      pos.current=target;setPosition(target);return
    }
    let frame=0
    const step=(t:number)=>{
      const k=Math.min(1,Math.max(0,(t-at)/duration))
      const f=k*k*(3-2*k)
      pos.current=start+(target-start)*f
      setPosition(pos.current)
      if(k<1)frame=requestAnimationFrame(step)
      else if(target>start&&base+target*extra>=a.threshold!&&base+start*extra<a.threshold!)pulse(n=>n+1)
    }
    frame=requestAnimationFrame(step)
    return ()=>cancelAnimationFrame(frame)
  },[choice,base,extra,a.threshold])
  const choose=(n:number)=>{
    if(n===choice)return
    materialSound.cue('latch')
    if(dial)dial.select(n)
    else setLocal(n)
    highlight(undefined)
  }
  const inspect=(key:Point)=>{
    if(key==='fixed'){toggle(!expanded);return}
    show({type:'calculation',proof:{
      title:'新买家 · 可转意向',value:num(extra,3)+' '+u,
      expression:num(base,3)+' + '+num(extra,3)+' = '+num(a.volume,3)+' '+u,
      note:'按全部计入试算。请先查买家、订单年度、指定供方和重复订单。核实前保留原安排。',
      assumed:'在现有买家之外，另有 '+num(extra,3)+' '+u+' 年度意向。',
      refs:[...new Set(a.rows.flatMap(r=>r.refs))],
    }})
  }
  return <div className={'line-preview extra-preview '+(gap>0?'warning':'')}>
    <div className="row spread">
      <div className="preview-readings"><strong><Type>{covers}</Type></strong><span><Type>{a.pending.length?'暂估订单覆盖率':'试算覆盖率'}</Type></span></div>
      <div className="extra-gap"><Type>{gap>0?'还差 '+num(gap,3)+' '+u:gap===0?'刚好达到约谈线':'高出约谈线 '+num(-gap,3)+' '+u}</Type></div>
    </div>
    <Stock capacity={cap} sector={a.s} gate={gate} volume={resting?amount:all} original={base} progress={resting?1:position} onCells={setCells}
      affected="新意向" fixed={base} fixedLabel="现有买家" provisional hypothetical flash={flash} onSource={inspect} onInspect={highlight} emphasize={hover}/>
    {expanded&&<div className="preview-info">{a.rows.map(r=><button key={r.org.id} disabled={!r.refs.length} onClick={()=>show({type:'evidence',id:r.open.refs[0]??r.gross.refs[0]??r.refs[0]})}><Type>{r.org.name} {num(r.amount,3)} {u}</Type></button>)}</div>}
    <div className="intention-stub">
      <button className="stub-label" onClick={()=>inspect('affected')} onMouseEnter={()=>highlight('affected')} onMouseLeave={()=>highlight(undefined)}>
        <i aria-hidden="true"/><Type>另有 {num(extra,3)} {u} 意向</Type>
      </button>
      <div className="stub-ratios" role="group" aria-label="试算新意向的兑现量">
        <div className="stub-slider" style={{transform:'translateX('+100*choice+'%)'}}/>
        {options.map((text,i)=><button key={text} aria-pressed={choice===i} onClick={()=>choose(i)}><Type>{text}</Type></button>)}
      </div>
    </div>
    <span className="stub-readout" role="status">{options[choice]}，{pct((base+choice*extra/2)/cap*100,gate)}。</span>
  </div>
}
