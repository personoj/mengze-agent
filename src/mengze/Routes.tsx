import { useId } from 'react'
import { num } from '../../shared/format.ts'
import type { Order } from './evidence.ts'
import type { Anchor } from '../atlas/engine.ts'

type P=[number,number]
type Props={order:Order,sites:Anchor[],picked?:string,samples:boolean,still:boolean,stems:string[]}
export function containsSite(site:Anchor,x:number,y:number){
 if(!site.pad)return false
 let inside=false
 const roof=(site.y-site.tip)*.37
 y+=roof
 for(let i=0,j=site.pad.length-1;i<site.pad.length;j=i++){
   const [a,b]=site.pad[i],[c,d]=site.pad[j]
   if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside
 }
 return inside
}
export function Routes({order:x,sites,picked,samples,still,stems}:Props){
 const id='stream'+useId().replace(/\W/g,'')
 const w=sites[0]?.w??800,h=sites[0]?.h??550
 const loc=([x,y]:P):P=>[x*w*.01,y*h*.01]
 const port=(id?:string)=>{
   const p=sites.find(s=>s.id===id)?.port
   return p&&loc(p)
 }
 const a=x.a,provider=port(a.provider?.id),project=port(a.lead?.id)
 const emphasis=x.rows.some(v=>v.org.id===picked)
 const selected=sites.find(p=>p.id===picked)
 const pool:P=[.52*w,.505*h]
 const globalSplit=!!x.allocated.get('pool')&&!samples
 const curves:{key:string,from:P,to:P,kind:'potential'|'pending'|'confirmed'|'sample',bright:boolean,value?:number}[]=[]
 for(const r of x.rows){
   const start=port(r.org.id)
   if(!start)continue
   const bright=!emphasis||r.org.id===picked
   const id=r.org.id
   if(samples){
     const wait=a.waits.find(w=>w.org.id===id)
     if(provider)curves.push({key:id,from:start,to:provider,kind:wait?'sample':'pending',bright})
     continue
   }
   const allocated=x.allocated.get(id)??0
   if(allocated&&provider)curves.push({key:id+'-confirmed',from:start,to:provider,kind:'confirmed',bright,value:allocated})
   if(r.value!=null&&r.value-allocated<=0)continue
   if(project)curves.push({key:id,from:start,to:globalSplit?pool:project,kind:r.value==null?'pending':'potential',bright,value:r.value!=null?r.value-allocated:undefined})
 }
 if(globalSplit&&project&&provider){
   curves.push({key:'retained',from:pool,to:provider,kind:'confirmed',bright:true,value:x.assigned})
   if(x.remaining>0)curves.push({key:'new',from:pool,to:project,kind:'potential',bright:true,value:x.remaining})
 }
 const quiet=still||matchMedia('(prefers-reduced-motion: reduce)').matches
 return <svg className="mz-traffic" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
   <defs><filter id={id+'shadow'} x="-6%" y="-20%" width="112%" height="150%"><feDropShadow dx="0" dy="1" stdDeviation="1.3" floodOpacity=".22" floodColor="#192d27"/></filter></defs>
   {selected?.pad&&<polygon points={selected.pad.map(p=>loc(p).join(',')).join(' ')} fill="#ffea8910" stroke="#ffffd4" strokeWidth="1.6" strokeLinejoin="round"/>}
   {curves.map(({key,from:[u,v],to:[U,V],kind,bright,value},i)=>{
    const fixed=kind==='confirmed',unknown=kind==='pending',orders=kind==='potential'
    const lift=Math.min(h*.155,Math.hypot(U-u,V-v)*.23)
    const d=`M${u} ${v} Q${.5*(u+U)} ${Math.max(16,Math.min(v,V)-lift)} ${U} ${V}`
    const color=unknown?'#8b7860':orders?'#995821':'#096651'
    const weight=unknown?1.5:2.3+(value&&x.pool?1.7*value/x.pool:0)
    return <g key={key} opacity={bright?1:.3}>
      <path d={d} stroke="#fffbece0" strokeWidth={weight+2.5} fill="none" filter={still?undefined:'url(#'+id+'shadow)'}/>
      <path d={d} fill="none" stroke={color} strokeWidth={weight} strokeDasharray={unknown?'2 6':fixed?'none':'7 4'} strokeLinecap="round"/>
      {!quiet&&!unknown&&bright&&<g>
        <circle r={fixed?5:4.2} fill={fixed?'#2eb78c':'#e9ab49'} stroke="#fffade" strokeWidth="1.65"><animateMotion path={d} dur={3.3+(i%3)*.56+'s'} begin={-.62*i+'s'} repeatCount="indefinite"/></circle>
        {fixed&&<circle r="4.5" fill="#2eb78c" stroke="#fffade" strokeWidth="1.65"><animateMotion path={d} dur={3.3+(i%3)*.56+'s'} begin={-1.66-.62*i+'s'} repeatCount="indefinite"/></circle>}
      </g>}
      <circle cx={u} cy={v} r="4.3" stroke="white" strokeWidth="1.9" fill={color}/><circle cx={U} cy={V} r="4.3" stroke="white" strokeWidth="1.9" fill={color}/>
    </g>
   })}
   {globalSplit&&<g transform={`translate(${pool[0]} ${pool[1]})`}><circle r="7" fill="#f7ffed" stroke="#906137" strokeWidth="2.2"/><circle r="3" fill="#a97438"/></g>}
   {stems.map((d,i)=><path key={i} d={d} fill="none" stroke="#fffcda" strokeWidth="1.8"/>)}
 </svg>
}

