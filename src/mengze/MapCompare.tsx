import { ArrowDownLeft,ArrowUpRight,ChevronDown,ChevronRight,Minus,X } from 'lucide-react'
import { areaLabel,away,city,observation,series } from '../../shared/flows.ts'
import type { Link,Direction,Family } from '../../shared/flows.ts'
import { related } from './regions.ts'
import type { Geo } from './types.ts'
import { Prose,Type } from '../Type.tsx'
export function MapCompare({g,close,select}:{g:Geo,close:()=>void,select:(l:Link)=>void}){
 const center=areaLabel[g.scope]
 const districts=g.targets.slice(0,3)
 const directions:Direction[]=[g.dir,g.dir==='in'?'out':'in']
 const unit=series[g.kind].unit
 return <section className="mz-block mz-evidence-pair">
  <div className="mz-pair-head"><h3>{center} · {series[g.kind].measure}</h3><button className="mz-ibtn" onClick={close} aria-label="结束城市对照"><X size={17}/></button></div>
  <div className="mz-comp-grid" style={{gridTemplateColumns:'auto repeat('+districts.length+', 1fr)'}}>
    <em>{unit}</em>
    {districts.map(name=><b key={name}><Type>{name}</Type></b>)}
    {directions.map((dir,i)=>{
      const r=districts.map(name=>related(g,name,dir))
      const max=Math.max(1,...r.flatMap(v=>v.map(each=>each.value)))
      const toward=dir==='in'
      return <div className={'mz-comp-row'+(i?'':' basis')} key={dir}>
       <span>{toward?<ArrowDownLeft size={15}/>:<ArrowUpRight size={15}/>}{toward?'流入':'流出'}</span>
       {r.map((values,j)=>values.length===1?<button key={j} onClick={()=>select(values[0])} title={values[0].from+' 至 '+values[0].to}><b><Type>{observation(values[0])}</Type></b><i><span style={{width:values[0].value*100/max+'%'}}/></i></button>:
         values.length?<button key={j} onClick={()=>select(values[0])} title="查看分项">{values.length} 条分项</button>:<small key={j}>未收录</small>)}
      </div>
    })}
  </div>
  
 </section>
}

