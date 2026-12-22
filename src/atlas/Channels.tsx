import { useId } from 'react'
import type { Assessment } from '../../shared/analysis.ts'
import type { Table } from './plan.ts'
import type { Anchor } from './engine.ts'
export type Lens='wait'|'orders'

export type Channel={id:string,to:string,state:'intention'|'trial'|'purchase'|'bound'|'confirmed'|'estimate'|'incident'}
export function channels(a:Assessment,lens:Lens,table:Table):Channel[]{
  const routes:Channel[]=[]
  for(const l of table.lots.slice(0,3)){
    if(!l.org)continue
    if(lens==='wait'){
      const target=a.result??a.pilot
      const receipt=target?.outcome?.deliveries?.find(t=>t.org===l.id)
      if(a.provider&&(a.slow.some(r=>r.org.id===l.id)||receipt)){
        const delivered=a.purchase?.org.id===l.id&&!!(a.purchase.orders?.sum??a.purchase.n)
        const faulty=receipt&&(!receipt.passed||receipt.days>(target?.target??Infinity))
        const involved=target?.participants?.includes(l.id)
        routes.push({id:l.id,to:a.provider.id,state:delivered?'purchase':faulty?'incident':involved?'trial':'intention'})
      }
    }else{
      const row=a.rows.find(r=>r.org.id===l.id)
      if(a.lead&&row&&!row.missing&&row.amount>0)routes.push({id:l.id,to:a.lead.id,state:row.isVerified?'confirmed':'estimate'})
    }
  }
  return routes
}
export function Channels({anchors,routes,selected,lens,added,compact=false}:{anchors:Anchor[],routes:Channel[],selected?:string,lens:Lens,added?:string,compact?:boolean}){
  const uid=useId().replace(/\W/g,'')
  const quiet=matchMedia('(prefers-reduced-motion:reduce)').matches
  const picked=anchors.find(a=>a.id===selected)
  const width=anchors[0]?.w??1000,height=anchors[0]?.h??621
  const unit=Math.max(.85,Math.min(1.12,width/1000))*(compact?.92:1)
  const u=width/100,v=height/100
  const linked=routes.some(r=>r.id===selected||r.to===selected)
  const port=(a:Anchor)=>[(a.port?.[0]??a.x)*u,(a.port?.[1]??a.y)*v]
  const sequence=routes.map(r=>({r,from:anchors.find(v=>v.id===r.id)!,to:anchors.find(v=>v.id===r.to)!})).filter(x=>x.from&&x.to).sort((a,b)=>a.from.y-b.from.y)
  return <svg className="atlas-currents" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <radialGradient id={uid+'bead'} cx="36%" cy="24%" r="76%">
        <stop stopColor="#fffcdd"/><stop offset=".46" stopColor="#ffe7a2"/><stop offset="1" stopColor="#e79436"/>
      </radialGradient>
    </defs>
    {!!picked?.pad&&!compact&&<g key={'selected-'+picked.id} className="lot-focus">
      <polygon points={picked.pad.map(([x,y])=>[x*u,y*v].join(',')).join(' ')} stroke="#06362c" strokeWidth={5*unit} strokeLinejoin="round" strokeOpacity=".17" fill="#fff9cd" fillOpacity=".038"/>
      <polygon points={picked.pad.map(([x,y])=>[x*u,y*v].join(',')).join(' ')} stroke="#fff4b3" strokeWidth={2.26*unit} strokeLinejoin="round" fill="none"/>
    </g>}
    {sequence.map(({r,from,to},i)=>{
      const [x,y]=port(from),[rx,ry]=port(to)
      const dx=rx-x,dy=ry-y
      const lift=Math.min(height*(compact?.165:.157),Math.abs(dx)*.241)
      // Order the arcs in camera space. A common berth is shared by the three
      // routes. Their tangents and running lights diverge before crossing the bank.
      const delta=(i-(sequence.length-1)/2)
      const trace=`M${x} ${y} C${x+dx*.28} ${y+dy*.06-lift*.73+delta*height*.036} ${x+dx*.71} ${ry-dy*.25-lift*.77+delta*height*.080} ${rx} ${ry}`
      const focus=r.id===selected||r.to===selected
      const delivered=r.state==='purchase',plotted=r.state==='intention'||r.state==='estimate'
      const ink=delivered?'#08694c':r.state==='incident'?'#b74722':lens==='orders'?'#a86a28':'#096558'
      const duration=(i*.29+2.8)+'s'
      const tip=i===sequence.length-1
      const weight=focus?3.04:1.96
      return <g key={r.id} className={'channel '+(focus?'on':'')+(r.id===added?' new-feed':'')} opacity={focus||delivered?1:linked?.75:.86}>
        <path d={trace} stroke="#0b342b" strokeOpacity=".28" strokeWidth={(weight+5)*unit} fill="none"/>
        <path d={trace} stroke="#fffdeb" strokeWidth={(weight+2.68)*unit} strokeLinecap="round" fill="none"/>
        <path d={trace} stroke={ink} strokeWidth={weight*unit} strokeDasharray={plotted?'7 7':undefined} strokeLinecap="round" fill="none"/>
        <circle cx={x} cy={y} r={(focus?7.42:5.64)*unit} stroke="#fffcea" fill={ink} strokeWidth={2.36*unit}/>
        {focus&&<circle className="channel-ring" cx={x} cy={y} r={11*unit} stroke="#fffbdc" fill="none" strokeWidth={2.17*unit}/>}
        {!quiet&&<g>
          <circle r={(focus?6.13:4.76)*unit} fill={focus?'url(#'+uid+'bead)':'#fffff0'} stroke={ink} strokeWidth={1.53*unit}/>
          <animateMotion key={trace} path={trace} dur={duration} begin={(-i*.71-.22)+'s'} repeatCount="indefinite"/>
        </g>}
        {tip&&<g><circle cx={rx} cy={ry} r={8.5*unit} fill="#fffef6" stroke={ink} strokeWidth={2.16*unit}/>
          <circle cx={rx} cy={ry} r={4.53*unit} fill={ink}/></g>}
      </g>
    })}
  </svg>
}
