import { useEffect, useState } from 'react'
import type { Assessment } from '../../shared/analysis.ts'
import { num, pct } from '../../shared/format.ts'
import { Type } from '../Type.tsx'
import { AdditionalOrder,type EstimateDial } from './AdditionalOrder.tsx'
import { Stock } from './Stock.tsx'
import { useDesk } from '../store.tsx'
import { LoadMeter } from '../Change.tsx'
import type { Version } from '../../shared/types.ts'
import { SlidersHorizontal } from 'lucide-react'

type Point='fixed'|'affected'|'held'
export function LinePreview({a,previous,onTry,dial}:{a:Assessment,previous?:Version,onTry?:()=>void,dial?:EstimateDial}){
  const {show}=useDesk()
  const [hover,setHover]=useState<Point>()
  const [info,setInfo]=useState(false)
  if(a.load==null||a.rate==null||a.cap==null||a.verdict==='check'||!a.rows.length)return <LoadMeter rate={a.rate} load={a.load} prior={previous?.load}/>
  if(a.supplement>0)return <AdditionalOrder key={a.signature} a={a} dial={dial}/>
  const firm=a.pending[0]??a.rows.find(r=>r.bound.n!=null||r.open.fact?.trust==='reported')??a.rows[0]
  const others=a.rows.filter(r=>r!==firm)
  const before=previous?.capacity===a.cap?previous.volume:undefined
  const action=(key:Point)=>{
    if(key==='fixed'&&others.length>1){setInfo(!info);return}
    const f=key==='fixed'?others[0]?.refs[0]:key==='held'?firm.bound.refs[0]||firm.open.refs[0]:firm.open.refs[0]||firm.gross.refs[0]
    if(f)show({type:'evidence',id:f})
  }
  return <div className={'line-preview '+(a.verdict==='hold'?'warning':'')}>
    <div className="row spread">
      <div className="preview-readings"><strong><Type>{pct(a.load,a.rate)}</Type></strong><span><Type>{a.pending.length?'暂估订单覆盖率':'订单覆盖率'}</Type></span></div>
      {onTry&&<button onClick={onTry}><SlidersHorizontal size={14}/><Type>换个数试算</Type></button>}
    </div>
    <Stock capacity={a.cap} volume={a.volume} sector={a.s} gate={a.rate} fixed={a.volume-firm.amount}
      original={before} affected={firm.org.name} deduction={before!=null&&firm.bound.n!=null&&Math.abs(before-a.volume-firm.bound.n)<.00001?'原厂锁定':'扣减'} provisional={firm.estimated} onSource={action} onInspect={setHover} emphasize={hover}/>
    {info&&<div className="preview-info">{others.map(r=><button key={r.org.id} onClick={()=>show({type:'evidence',id:r.open.refs[0]??r.gross.refs[0]??r.refs[0]})}>{r.org.name} {num(r.amount)} {a.s.unit}</button>)}</div>}
  </div>
}
