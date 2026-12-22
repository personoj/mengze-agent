import { useLayoutEffect,useMemo,useRef,useState } from 'react'
import { ArrowDown, ArrowRight, ArrowUpRight, BookOpenText, Check, ChevronDown, CircleHelp, CornerDownRight, Factory, LineChart, Minus, Plus, RotateCcw, Scale, SlidersHorizontal, Trees, Zap } from 'lucide-react'
import { assess } from '../../shared/analysis.ts'
import { adjustedCounty,coefficient,breakpoint,countyResearch,countyBoundary,traceCounty } from '../../shared/study-question.ts'
import { num } from '../../shared/format.ts'
import { goals,focusGoal } from '../../shared/planning.ts'
import { council } from '../../shared/council.ts'
import type { Goal } from '../../shared/planning.ts'
import type { Plan } from '../../shared/types.ts'
import { useDesk } from './desk.ts'
import { Readable } from './Readable.tsx'
import type { Props } from './Tools.tsx'
import { Prose,Type } from '../Type.tsx'
import { Portrait } from './Identity.tsx'
import './strategy.css'

type RegionInputs={firmEnd:number,gdpEnd:number,flowMean:number}
function Skyline({first,last,gdp0,gdp1}:{first:number,last:number,gdp0:number,gdp1:number}){
 const count=8,cap=Math.max(first,last,1)
 const levels=[3,6,8,5,9,7,4,6,7,4,3,5]
 const unit0=gdp0/Math.max(1,first),unit1=gdp1/Math.max(1,last)
 const unit=Math.max(unit0,unit1,.1)
 const yy=(k:number)=>92-k/unit*57
 return <svg className="mz-skyline" viewBox="0 0 490 147" aria-hidden>
   <defs>
     <linearGradient id="mint-city" x2=".4" y2="1"><stop stopColor="#c3e9d5"/><stop offset="1" stopColor="#399383"/></linearGradient>
     <linearGradient id="city-haze" x1=".5" x2=".5" y1="0" y2="1"><stop stopColor="#d9f0e4"/><stop offset="1" stopColor="#fffcf2"/></linearGradient>
   </defs>
   <path d="M0 83Q39 55 89 70T177 44Q195 34 221 55T295 47Q350 22 392 51T490 30V136H0Z" fill="#d7e9df"/>
   <path d="M0 79Q60 58 104 81T168 72Q196 49 233 78Q263 93 280 74T360 59Q426 70 490 47V147H0Z" fill="#b7dcd1"/>
   <path d="M0 98Q112 71 207 96T358 92T490 85V147H0Z" fill="url(#city-haze)"/>
   <path d="M207 150q62-22 24-37t36-24q-47 12-12 23t-11 38" fill="#95ccc0"/>
   <circle cx="406" cy="29" r="16" fill="#f4c582" opacity=".9"/>
   {[first,last].map((n,i)=>{
     const density=10*n/cap
     const x0=i?294:27,ratio=(i?unit1:unit0)/unit
     return <g key={i}>
       {levels.map((v,k)=>{
         const x=x0+k*14,y=105+Math.cos(k*2.9)*4
         const height=(10+v*5)*ratio+5
         return <g key={k} transform={`translate(${x} ${y})`}>
           <g style={{transform:'scaleY('+(k<density?1:.065)+')',transition:'transform .37s ease-out'}}>
            <path d="M-3 0l7-4h20l-6 5Z" fill="#307560" opacity=".19"/>
            <rect x="0" y={-height} width="12" height={height} fill={i?'url(#mint-city)':'#96baba'}/>
            <path d={`M12 0l4 -3v${-height}l-4 3Z`} fill={i?'#317669':'#617f80'}/>
            <path d={`M0 ${-height}l4 -3h12l-4 3Z`} fill="#ffffeb"/>
            {Array.from({length:Math.floor(height/5)},(_,j)=><path key={j} d={`M2 ${-4-j*5}h8`} stroke="#ffffdd" strokeWidth="1.1" opacity=".72"/>)}
           </g>
         </g>
       })}
     </g>
   })}
   <path d={`M99 ${yy(unit0)-14} L366 ${yy(unit1)-14}`} fill="none" stroke="#135f52" strokeWidth="2.6" strokeDasharray="5 4"/>
   {[[99,unit0],[366,unit1]].map(([x,v])=><g key={x}><circle cx={x} cy={yy(v)-14} r="5.5" stroke="#fffee6" strokeWidth="2.3" fill="#146e5c"/></g>)}
 </svg>
}

export function Study({call}:Props){
 const [desk,s]=useDesk(),b=s.boot.book,f=call.frame
 const a=useMemo(()=>assess(b,f.sid),[b,f.sid])
 const plan:Plan={sid:f.sid,intent:'study',tools:['算县域分型'],countyTrial:f.trial?.countyTrial}
 const base=traceCounty(b,plan,a),data=base.d.data
 const [draft,put]=useState<Partial<RegionInputs>>({})
 const [expanded,expand]=useState(false)
 const testing=!!Object.keys(draft).length
 const hypothetical=testing?{countyTrial:{...plan.countyTrial,...draft}}:plan
 const d=adjustedCounty(data,hypothetical),v=d.data
 const [k0,k1,Y0,Y1,F]=[v.firmStart??0,v.firmEnd??0,v.gdpStart??0,v.gdpEnd??0,v.flowMean??0]
 const focus=d.factor==='ability'
 const limit=breakpoint(v)
 const words='如果期末规上企业数为 '+k1+' 家，'+(focus?'期末 GDP 为 '+num(Y1,4)+' 亿元':'人口净流均值为 '+F)+'，县域共生分型和核查方向如何变化？'
 const write=(key:keyof RegionInputs,n:number)=>put(prev=>({...prev,[key]:n}))
 return <div className="mz-tool-section mz-study">
   <section className="mz-block mz-research-result">
     <div className="mk-study-line">
       <span>{b.area} · {testing||base.condition?'试算':b.demo?'模拟样本':'县域初判'}</span>
       <button className="mz-secondary" onClick={()=>{expand(!expanded);put({})}}>{expanded?<RotateCcw size={17}/>:<SlidersHorizontal size={17}/>}{expanded?'还原':'试算'}</button>
     </div>
     <div className="mk-study-main"><h3>{d.kind}</h3><span>{d.short.replace('单位企业产出','产出指标')}</span></div>
     <Skyline first={k0} last={k1} gdp0={Y0} gdp1={Y1}/>
     <div className="mz-sample-years">{[[v.firstYear,v.firmStart],[v.lastYear,v.firmEnd]].map(([y,n],i)=><div key={i}><b>{y} 年</b> · 规上企业 {n??'—'} 家</div>)}</div>
     <div className="mz-research-stat"><span>{focus?'GDP / 规上企业数 · 年均对数变化':v.flowStart+'—'+v.flowEnd+' 年人口净流均值'}</span><b>{focus?coefficient(d.capacity):v.flowMean!=null?num(F,4):'按题设方向'}</b></div>
   </section>
   <section className="mk-next"><div><span>优先核查</span><h3>{d.focus.replace(/先查|。/g,'')}</h3></div>
     <button className="mz-primary" onClick={()=>desk.bring('@知微 '+d.notes.question,f.sid)}>交给知微</button>
   </section>
   {expanded&&<section className="mz-block mz-adjust">
      <h3>调整县域条件<small>档案仍为{a.study.kind}</small></h3>
      <label><span>期末规上企业数</span><input type="number" value={k1} min={1} onChange={e=>write('firmEnd',Math.min(1e6,Math.max(1,Math.round(+e.target.value))))}/>家</label>
      {focus?<label><span>期末地区生产总值</span><input type="number" step=".1" value={Y1} onChange={e=>write('gdpEnd',Math.max(.001,Math.min(1e6,+e.target.value)))}/>亿元</label>:
       <label><span>同期人口净流均值</span><input type="number" value={F} onChange={e=>write('flowMean',Math.max(-1e7,Math.min(1e7,+e.target.value)))}/></label>}
      <button className="mz-primary" onClick={()=>{desk.bring('@观澜 '+words,f.sid)}}>带入会商</button>
      {limit!=null&&<button className="mz-secondary" onClick={()=>write('gdpEnd',limit)}>代入临界值</button>}
   </section>}
   <details className="mz-block mz-method-source"><summary>分型依据 <ChevronDown size={17}/></summary>
      <p>{limit==null?'规上企业数未增长，转看人口净流。':v.firstYear+' 年 GDP '+num(Y0,4)+' 亿元，'+v.lastYear+' 年 '+num(Y1,4)+' 亿元。按当前企业数，期末 GDP 超过 '+num(limit,4)+' 亿元才进入共生型。'}</p>
      {focus&&<p>这一比值衡量县域经济总量与企业数量的相对变化。单家企业的实际产出还要查企业报表。</p>}<p>{d.notes.alternative}</p><p>{countyResearch}</p><p>{countyBoundary}</p><small>{v.source}。{base.guard}</small></details>
 </div>
}

export function Priorities({call}:Props){
 const [desk,s]=useDesk(),b=s.boot.book
 const original=focusGoal(b)
 const [goal,set]=useState<Goal>(original)
 const rows=useMemo(()=>council({...b,targets:[...(b.targets??[]),{id:'preview',goal,at:new Date(call.frame.at).toISOString(),actor:'试算'}]}).rows,[b,goal,call.frame.at])
 const base=useMemo(()=>council(b).order,[b])
 const host=useRef<HTMLDivElement>(null)
 const previous=useRef(new Map<string,number>())
 useLayoutEffect(()=>{
   if(!host.current)return
   for(const el of host.current.querySelectorAll<HTMLElement>('[data-sector]')){
     const k=el.dataset.sector!,y=el.offsetTop,old=previous.current.get(k)
     if(old!=null&&old!==y&&!matchMedia('(prefers-reduced-motion: reduce)').matches)el.animate([{transform:'translateY('+(old-y)+'px)'},{transform:'none'}],{duration:520,easing:'cubic-bezier(.2,.8,.2,1)'})
     previous.current.set(k,y)
   }
 },[goal])
 return <div className="mz-tool-section mz-priorities">
   <div className="mz-tool-intro"><div><small>{b.area} · {goal===original?'本期目标':'目标试算'}</small><h2><Prose>{goals[goal].label}</Prose></h2></div><Portrait who="观澜"/></div>
   <div className="mz-tabs">{(Object.keys(goals) as Goal[]).map(k=><button key={k} className={goal===k?'picked':''} onClick={()=>set(k)}>{goals[k].short}</button>)}</div>
   
   <div ref={host} className="mz-priority-stack">{rows.map((row,i)=>{
     const lift=base.indexOf(row.sid)-i
     return <section key={row.sid} className="mz-block" data-sector={row.sid}>
       <div className="mz-priority-head"><span>{'0'+(i+1)}</span><b>{row.a.s.name}</b><em>{row.measure}</em>{lift!==0&&<small>{lift>0?'升':'降'}{Math.abs(lift)} 位</small>}</div>
       <h3><Prose>{row.action}</Prose></h3><Readable className="mz-priority-desc">{row.text}</Readable>
       <button className="mz-link" onClick={()=>desk.bring('@观澜 按“'+goals[goal].label+'”这一目标，'+row.a.s.name+'为什么要'+row.action+'？',row.sid)}>请观澜展开</button>
     </section>
   })}</div>
 </div>
}

