import { memo, useId, useLayoutEffect, useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import { Type } from '../Type.tsx'
import { num, pct } from '../../shared/format.ts'
import type { Industry } from '../../shared/types.ts'
import {Bobbin,Cases,Flanges,goods,type Finish} from './CargoModels.tsx'
import './stock.css'

type Material = 'cedar'|'jade'|'gold'|'frost'|'slate'
const palette:Record<Material,string[]>={
  cedar:['#124e48','#2d766a','#429684','#1b7065','#15544e','#86baa8','#d7eee0','#2b796d'],
  jade:['#3c7665','#62a58a','#87c5a6','#5aa88b','#347965','#b7dbc3','#f4f4df','#67af95'],
  gold:['#9d5b26','#cb8033','#f2bd65','#dfa24d','#b1702d','#edd095','#fff2cd','#d9ab62'],
  frost:['#2d5668','#467b91','#8bb6cb','#568ba3','#24465c','#a1c4cb','#e7eff2','#50798d'],
  slate:['#354e56','#748783','#a1b2ad','#657f7a','#3b544f','#c6d7ca','#f6f4de','#75897e']
}
function materialModel(key:Material,uid:string,shape:'film'|'freight'|'metal',finish?:Finish){
  const c=palette[key],name=uid+key
  return <g key={name}>
    <linearGradient id={name+'coat'}>
      {[0,.07,.26,.49,.83,.97,1].map((offset,i)=><stop key={i} offset={offset} stopColor={c[[0,1,2,3,4,1,0][i]]}/>)}
    </linearGradient>
    <linearGradient id={name+'cap'} x1="0" x2=".95" y1=".15" y2=".9"><stop stopColor={c[6]}/><stop offset="1" stopColor={c[5]}/></linearGradient>
    <g id={name}>
      {finish==='textile'?<Bobbin id={name} c={c}/>:shape==='film'?<g>
        <path d="M-19 0H19V69A19 7.6 0 0 1-19 69Z" fill={'url(#'+name+'coat)'} stroke={c[0]} strokeWidth=".62"/>
        <path d="M-19 1H19V68.65A19 7.6 0 0 1-19 68.65Z" fill={'url(#'+uid+'filmGlass)'}/>
        <path d="M-19 0C-13 10 12 10 19 0L19 8Q3 18-19 9Z" fill={c[0]} fillOpacity=".29"/>
        <path d="M-19 4C-11 14 10 14 19 4M-19 7C-9 16 13 15 19 6" stroke={c[6]} strokeWidth=".49" fill="none" opacity=".5"/>
        <path d="M-19 66A19 7.3 0 0 0 19 66V70A19 7.3 0 0 1-19 70Z" fill="#072e2b" opacity=".29"/>
        <path d="M-19 58C-14 65 10 68 19 58M-19 60C-14 67 10 70 19 60" stroke={c[6]} fill="none" strokeWidth=".49" opacity=".67"/>
        <path d="M-19 65C-15 73 14 74 19 65" stroke={'url(#'+uid+'foil)'} strokeWidth="1.2" fill="none"/>
        <path d="M-19 68C-15 76 14 77 19 68" stroke={c[6]} strokeWidth=".4" fill="none" opacity=".66"/>
        <g opacity=".26" fill="none" stroke={c[5]} strokeWidth=".42">
          {[0,2,4,6,8].map(t=><path key={t} d={`M-19 ${52-t}Q-8 ${46-t} -2 ${54-t}T19 ${51-t}`}/>)}
        </g>
        <g transform="translate(-.8 4.4) scale(.92 .9)">
          <use href={'#'+uid+'reed'} transform="translate(.6 .7)" color={c[0]} opacity=".62"/>
          <use href={'#'+uid+'reed'} color={c[6]} opacity=".86"/>
          <path d="M-8 51L-13 36M-7 54L7 47M-2 45L-6 28M-1 43L13 37M1 36L2 22M4 33L15 29M8 27L14 17" stroke={c[1]} strokeWidth=".41" opacity=".85"/>
          <circle cx="-8.4" cy="19" r="4.2" fill={'url(#'+uid+'foil)'}/>
          <path d="M-14 17H-7M-10 20H-3M-13 22H-10" stroke={c[4]} strokeWidth=".49"/>
        </g>
        <path d="M-14.8 5L-10.9 6.1L-11.6 73.7L-14.7 72Z" fill="#fff" opacity=".1"/>
        <path d="M-13 5.5V72" stroke="#f3fff7" strokeWidth="1.05" opacity=".32"/>
        <path d="M-16.5 5V66M13 7V70" stroke="#fff" strokeWidth=".49" opacity=".35"/>
        <path d="M17 8V61" stroke={c[0]} strokeWidth=".8" opacity=".8"/>
        <ellipse rx="19" ry="7.7" fill={'url(#'+name+'cap)'} stroke={c[0]} strokeWidth=".74"/>
        <ellipse rx="18.65" ry="7.34" fill={'url(#'+uid+'filmTop)'} stroke={c[6]} strokeWidth=".42"/>
        {Array.from({length:10},(_,i)=>18.1-i*1.05).map((r,j)=><ellipse key={r} rx={r} ry={r*.382} fill="none" stroke={j%2?c[6]:c[4]} strokeWidth={j%2?.65:.34} opacity={j%2?.91:.65}/>)}
        <path d="M3 -2L12 -5.3Q15 -4.4 18 -2L4 1M-4 -1L-17 2.5Q-14 5 -12 5L-3 1" fill="white" opacity=".52"/>
        <ellipse rx="7.8" ry="3.27" fill={'url(#'+uid+'foil)'} stroke="#ffefd5" strokeWidth=".86"/>
        <ellipse rx="6.2" ry="2.62" fill={'url(#'+uid+'core)'}/>
        <ellipse cx="-3.8" cy="1.5" rx="1.9" ry=".46" fill="#f5cd91" opacity=".85"/>
      </g>:shape==='freight'?<Cases c={c} id={name} cold={finish==='frozen'}/>:<Flanges c={c} id={name}/>}
    </g>
  </g>
}
export const Cast=memo(function Cast({id,shape,sector}:{id:string,shape:'film'|'freight'|'metal',sector?:Industry}){
  const finish=sector?goods(sector):shape==='freight'?'frozen':undefined
  return <defs>
    <linearGradient id={id+'filmGlass'}>
      <stop stopColor="#062723" stopOpacity=".58"/><stop offset=".053" stopColor="#fff" stopOpacity=".18"/>
      <stop offset=".12" stopColor="#faf7e5" stopOpacity=".02"/><stop offset=".32" stopColor="#fffdef" stopOpacity=".3"/>
      <stop offset=".44" stopColor="white" stopOpacity="0"/><stop offset=".6" stopColor="#113c31" stopOpacity=".1"/>
      <stop offset=".789" stopColor="#051b18" stopOpacity=".32"/><stop offset=".897" stopColor="#81a08e" stopOpacity=".13"/>
      <stop offset=".96" stopColor="#e8f7d9" stopOpacity=".42"/><stop offset="1" stopColor="#021f1a" stopOpacity=".5"/>
    </linearGradient>
    <linearGradient id={id+'filmTop'} x1=".31" y1=".19" x2=".6" y2=".92">
      <stop stopColor="#fff" stopOpacity=".1"/><stop offset=".38" stopColor="#fff8e7" stopOpacity=".64"/>
      <stop offset=".74" stopColor="#f3e2c9" stopOpacity=".29"/><stop offset="1" stopColor="#f7ecdb" stopOpacity=".86"/>
    </linearGradient>
    <linearGradient id={id+'foil'}>
      {['#b58d51','#e5c183','#fff3bd','#d7aa66','#99683c','#fbd799','#daa561'].map((col,i)=><stop key={i} offset={i/6} stopColor={col}/>)}
    </linearGradient>
    <linearGradient id={id+'core'} x1="0.3" y1="0.2" x2=".9" y2=".95"><stop stopColor="#372d22"/><stop offset=".9" stopColor="#997447"/></linearGradient>
    <linearGradient id={id+'ledge'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#69847c"/><stop offset=".2" stopColor="#9cafa7"/><stop offset=".55" stopColor="#839b92"/><stop offset="1" stopColor="#57746b"/></linearGradient>
    <linearGradient id={id+'rail'}><stop stopColor="#dae4db"/><stop offset=".5" stopColor="#c6d7cd"/><stop offset="1" stopColor="#d7dfd5"/></linearGradient>
    <linearGradient id={id+'glass'} x1=".5" y1="0" x2=".5" y2="1"><stop stopColor="white" stopOpacity=".3"/><stop offset="1" stopColor="#e6eddf" stopOpacity=".6"/></linearGradient>
    <radialGradient id={id+'shadow'}><stop stopColor="#092f29" stopOpacity=".55"/><stop offset="1" stopColor="#14362e" stopOpacity="0"/></radialGradient>
    <pattern id={id+'reserved'} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(33)"><path d="M0 0V7" stroke="#b96b3d" strokeOpacity=".36" strokeWidth="2.3"/></pattern>
    <g id={id+'lock'}>
      <circle r="10.9" fill="#fbf6e9" stroke="#ddb885" strokeWidth=".9"/>
      <path d="M-3.45 -.8V-3.3A3.45 3.6 0 0 1 3.45 -3.3V-.8" fill="none" stroke="#ab6a36" strokeWidth="1.65"/>
      <rect x="-5.74" y="-2" width="11.48" height="8.8" rx="2.4" fill="#b37845"/>
      <circle r="1.15" cy="1.56" fill="#fffef2"/>
      <path d="M0 2V4" stroke="#fffef2" strokeWidth="1.2" strokeLinecap="round"/>
    </g>
    <g id={id+'released'}>
      <circle r="10.7" fill="#784c24" fillOpacity=".93" stroke="#fff0bc" strokeWidth=".97"/>
      <path d="M-3.6 -1.2V-3.3A3.55 3.8 0 0 1 3.43 -4.9" fill="none" stroke="#fff4d3" strokeWidth="1.67" strokeLinecap="round"/>
      <rect x="-5.65" y="-2.2" width="11.35" height="8.9" rx="2.42" fill="#fff0bd"/>
      <circle r="1.1" cy="1.5" fill="#99612f"/>
      <path d="M0 2V4" stroke="#99612f" strokeWidth="1.2" strokeLinecap="round"/>
    </g>
    <g id={id+'reed'} fill="currentColor">
      <path d="M-10 61Q-6 39 11 19" fill="none" stroke="currentColor" strokeWidth="1"/>
      <path d="M-8 52Q-19 44 -13 35Q-7 41 -8 52M-7 54Q-2 44 8 47Q-1 55 -7 54M-3 45Q-12 34 -6 28Q-2 33 -3 45M-2 44Q4 34 13 37Q6 43 -2 44M2 35Q-4 28 2 22Q4 28 2 35M4 32Q8 25 15 29Q10 33 4 32M7 27Q7 19 14 17Q14 23 7 27"/>
    </g>
    <g id={id+'empty'} stroke="#92a69c" strokeWidth="1.3" strokeDasharray="3 3.7" opacity=".68">
      {shape==='freight'?<rect x="-19" y="-3" width="38" height="79" rx="4" fill={'url(#'+id+'glass)'}/>:<>
        <path d="M-19 0V69A19 7 0 0 0 19 69V0" fill={'url(#'+id+'glass)'}/>
        <ellipse rx="19" ry="7.5" fill="#f0f4eb"/>
      </>}
    </g>
    {(Object.keys(palette) as Material[]).map(k=>materialModel(k,id,shape,finish))}
  </defs>
})
export const limit=(n:number)=>Math.max(0,Math.min(1,n))
export function smallMotion(){return matchMedia('(prefers-reduced-motion: reduce)').matches}
export function useWidth<T extends HTMLElement>(){
  const ref=useRef<T>(null)
  const [width,setWidth]=useState(780)
  useLayoutEffect(()=>{
    const el=ref.current
    if(!el)return
    setWidth(el.clientWidth)
    const tracking=new ResizeObserver(entries=>setWidth(entries[0].contentRect.width))
    tracking.observe(el)
    return()=>tracking.disconnect()
  },[])
  return [ref,width] as const
}
export function stockShape(s:Industry){
  const form=goods(s)
  if(form==='printed'||form==='textile')return 'film'
  if(form==='metal')return 'metal'
  return 'freight'
}
export function shelfVolume(start:number,end:number,cells:number,capacity:number,progress:number){
  if(progress<=0||start===end)return start
  if(progress>=1)return end
  const unit=capacity/cells,position=start+(end-start)*progress
  if(!(unit>0)||Math.abs(start-end)<unit)return position
  // The quantity changes as each roll passes the midpoint of its departure.
  const multiple=Math.round(position/unit)*unit
  if(multiple>=Math.max(start,end))return Math.max(start,end)
  if(multiple<=Math.min(start,end))return Math.min(start,end)
  return Math.abs(position-start)<Math.abs(position-multiple)?start:Math.abs(position-end)<Math.abs(position-multiple)?end:multiple
}
export type StockProps={
  sector:Industry
  capacity:number
  volume:number
  gate:number
  fixed:number
  original?:number
  provisional?:boolean
  flash?:number
  onCells?:(n:number)=>void
  onDrag?:(value:number)=>void
  deduction?:string
  affected:string
  fixedLabel?:string
  hypothetical?:boolean
  restricted?:{start:number,end:number}
  emphasize?:'fixed'|'affected'|'held'
  progress?:number
  onSource?:(key:'fixed'|'affected'|'held')=>void
  onInspect?:(key:'fixed'|'affected'|'held'|undefined)=>void
}
export function Stock({sector,capacity,volume,gate,fixed,original=volume,affected,fixedLabel,hypothetical,restricted,emphasize,progress,onSource,onInspect,onDrag,onCells,flash,provisional=false,deduction='扣减'}:StockProps){
  const uid=useId().replace(/[^a-zA-Z0-9]/g,'')+'roll'
  const [ref,width]=useWidth<HTMLDivElement>()
  const size=width<485?10:20
  useLayoutEffect(()=>{onCells?.(size)},[size,onCells])
  const shape=stockShape(sector)
  const space=44,margin=11,w=size*space+margin*2
  const unit=capacity/size
  const actual=volume/unit,prior=original/unit
  const target=margin+space*size*gate/100
  const y0=53
  const g=progress??1
  const slide=(e:React.PointerEvent<SVGSVGElement>)=>{
    if(!onDrag||!e.isPrimary)return
    const bounds=e.currentTarget.getBoundingClientRect()
    const x=(e.clientX-bounds.left)/bounds.width*w
    let cells=Math.min(size,Math.max(0,(x-margin)/space))
    if(Math.abs(Math.round(cells)-cells)<.185)cells=Math.round(cells)
    const value=cells*unit
    onDrag(Math.abs(value-capacity*gate/100)<unit*.165?capacity*gate/100:value)
  }
  const gold=provisional||(progress!=null&&g<.06)
  const shown=shelfVolume(original,volume,size,capacity,g)
  const removed=Math.max(0,original-shown)
  const ledger=progress!=null&&progress>=.06&&original>volume&&!hypothetical
  const counted=ledger?volume:shown
  const released=restricted?Math.max(0,Math.min(restricted.end,volume)-restricted.start):0
  const locked=restricted?Math.max(0,restricted.end-restricted.start-released):0
  return <div className={'stock-chart '+(gold?'provisional':'')+(restricted?' unlocking':'')} ref={ref} data-kind={shape}>
    <div key={flash||0} className={'stock-gate '+(flash?'shifted':'')} style={{left:Math.min(84,Math.max(16,100*target/w))+'%'}}><Type>约谈线</Type><b><Type>{pct(gate)}</Type></b></div>
    <svg className={'stock-art '+(onDrag?'seek':'')}
      onPointerDown={e=>{if(onDrag&&e.button===0){e.currentTarget.setPointerCapture(e.pointerId);slide(e)}}}
      onPointerMove={e=>{if(onDrag&&e.currentTarget.hasPointerCapture(e.pointerId))slide(e)}}
      onPointerUp={e=>{if(onDrag&&e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)}} viewBox={`0 0 ${w} 167`} role="img" aria-label={`按年产${num(capacity)}${sector.unit}计，当前可计订单${num(shown)}${sector.unit}，门槛${pct(gate)}`}>
      <Cast id={uid} shape={shape} sector={sector}/>
      <g aria-hidden="true">
        <ellipse cx={w/2} cy="154" rx={w/2} ry="12" fill={'url(#'+uid+'shadow)'} opacity=".29"/>
        <path d={`M2 139 L12 117 H${w-12} L${w-2} 139Z`} fill={'url(#'+uid+'rail)'} stroke="#a3b5aa" strokeWidth=".9"/>
        <rect x="2" y="139" width={w-4} height="11" rx="4" fill={'url(#'+uid+'ledge)'}/>
        <rect x="3" y="140" width={w-6} height="2" rx="1" fill="#c7dbce"/>
        <path d={`M4 147.5 H${w-4} M10 119.5 H${w-11}`} stroke="#1b453d" strokeWidth=".6" strokeOpacity=".41"/>
        <path d={`M7 136.5 H${w-7} M6 138 H${w-6}`} stroke="#f0f8e4" strokeWidth=".6" strokeOpacity=".95"/>
        <rect x="4" y="149" width={w-8} height="2" rx="1" fill="#dbe3d9"/>
        {Array.from({length:size+1},(_,i)=><g key={i} transform={'translate('+(margin+i*space)+' 0)'}>
          <path d="M0 119V137" stroke="#dfeae0" strokeWidth="2"/>
          <circle cx="0" cy="145" r="1.55" fill="#496a60"/>
          <path d="M-.7 144.5H.7" stroke="white" strokeOpacity=".75" strokeWidth=".92"/>
        </g>)}
      </g>
      {Array.from({length:size},(_,i)=>{
        const x=margin+(i+.5)*space
        const left=limit(fixed/unit-i)
        const value=limit(actual-i)
        const prev=limit(prior-i)
        const drops=prev>value
        const travel=Math.abs(prior-actual)
        const middle=travel>1?Math.abs(prior-i-(prev+value)*.5)/travel:.5
        const duration=Math.min(1,1.49/Math.max(1,travel))
        const stage=limit((g-Math.max(0,Math.min(1-duration,middle-duration*.5)))/duration)
        const k=stage*stage*(3-2*stage)
        const whole=drops&&prev>0&&value===0
        const fill=whole?(k>=1?0:prev):prev+(value-prev)*k
        const sink=prev===value?0:whole?2*Math.sin(Math.PI*k*2)-28*k:drops?-3*Math.sin(Math.PI*k):Math.sin(Math.PI*k)*-8
        const isFixed=left>0&&left>=fill
        const limitStart=restricted?limit(restricted.start/unit-i):1
        const limitEnd=restricted?limit(restricted.end/unit-i):0
        const remains=limitEnd-Math.max(limitStart,fill)
        const frees=Math.min(fill,limitEnd)-limitStart
        const code=isFixed?'fixed':fill>.01?'affected':drops?'held':undefined
        const baseShade:Material=shape==='freight'?'frost':shape==='metal'?'slate':'cedar'
        const tone=isFixed?baseShade:gold||whole?'gold':'jade'
        const dim=emphasize&&emphasize!==code
        const lift=code&&emphasize===code?-5:0
        return <g key={i} className={'stock-item '+(code&&onSource?'inked':'')} transform={`translate(${x} ${y0})`} style={{opacity:dim?.66:1}}
            onMouseMove={e=>{if(e.movementX||e.movementY)onInspect?.(code)}} onMouseLeave={()=>onInspect?.(undefined)} onClick={()=>code&&onSource?.(code)}>
          <use href={'#'+uid+'empty'} opacity={1-Math.pow(fill,4)}/>
          {(drops||remains>0)&&<g opacity={remains>0?1:limit(k*(1-value)*2)}>
            {remains>0&&<clipPath id={uid+'reserved'+i}><rect x={-22+44*Math.max(limitStart,fill)} y="-12" width={44*remains} height="100"/></clipPath>}
            <g clipPath={remains>0?'url(#'+uid+'reserved'+i+')':undefined}>
            <path d="M-19 0H19V69A19 7 0 0 1-19 69Z" fill={'url(#'+uid+'reserved)'}/>
            <ellipse rx="18.7" ry="7.4" fill="#f7e4cd" fillOpacity=".78" stroke="#c5956e" strokeDasharray="3 3"/>
            {(whole&&deduction==='原厂锁定'||remains>.72)&&Math.abs(x-target)>14&&<use href={'#'+uid+'lock'} transform="translate(0 37)" opacity={remains>0?1:limit(2*k-1)}/>}
            </g>
          </g>}
          {fill>0&&<g>
            <ellipse cx="3" cy="73" rx="26" ry="11" fill={'url(#'+uid+'shadow)'} opacity={fill*.92*(whole?1-k:1)}/>
            <g className="stock-lift" style={{transform:'translateY('+lift+'px)'}}>
              <g transform={`translate(${whole?k*4:0} ${sink}) rotate(${whole?7*k:0} 0 68)`} opacity={whole?1-k**1.18:prev===value?1:1-Math.sin(Math.PI*k)*.15}>
                <clipPath id={uid+'part'+i}><rect x="-22" y="-12" width={44*fill} height="100"/></clipPath>
                <g clipPath={fill>=.999?undefined:'url(#'+uid+'part'+i+')'}>
                  <use href={'#'+uid+tone}/>
                  {frees>0&&<>
                    <clipPath id={uid+'part-gold'+i}><rect x={-22+44*limitStart} y="-12" width={44*frees} height="100"/></clipPath>
                    <use href={'#'+uid+'gold'} clipPath={'url(#'+uid+'part-gold'+i+')'}/>
                    {frees>.74&&<use className="will-release" href={'#'+uid+'released'} y="37"/>}
                  </>}
                  {left>0&&!isFixed&&<>
                    <clipPath id={uid+'fix'+i}><rect x="-22" y="-12" width={44*left} height="100"/></clipPath>
                    <use href={'#'+uid+baseShade} clipPath={'url(#'+uid+'fix'+i+')'}/>
                  </>}
                </g>
              </g>
            </g>
          </g>}
          <rect x="-22" y="-15" width="44" height="100" fill="transparent"/>
        </g>
      })}
      <g pointerEvents="none" aria-hidden="true">
        {!!flash&&<g key={'bar'+flash} className="stock-ping"><path d={`M${target} 29 V155`} stroke="#de9146" strokeWidth="14" strokeLinecap="round"/><circle cx={target} cy="156" r="9" fill="#eb9e51"/></g>}
        <path d={`M${target} 27 V157`} stroke="#fffef8" strokeWidth="4.8" opacity=".97"/>
        <path d={`M${target} 27 V157`} stroke="#aa532b" strokeWidth="2.5" strokeDasharray="6 3"/>
        <path d={`M${target-5} 31L${target} 38L${target+5} 31Z`} fill="#aa532b"/>
        <circle cx={target} cy="156" r="3.5" stroke="white" strokeWidth="1.4" fill="#ae5428"/>
      </g>
      {onDrag&&<g className="stock-grip" transform={`translate(${margin+space*limit(volume/capacity)*size} 0)`}>
        <path d="M0 45V150" stroke="white" strokeWidth="4"/>
        <path d="M0 45V150" stroke="#12695a" strokeWidth="2"/>
        <circle cy="100" r="15" fill="#0e675a" stroke="#f4fbef" strokeWidth="2.4"/>
        <path d="M-4 96l-4 4 4 4M4 96l4 4 -4 4" fill="none" stroke="white" strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round"/>
      </g>}
    </svg>
    <div className="stock-legend" aria-label="订单组成">
      {[
        {key:'fixed' as const,text:fixedLabel||(affected?'其他企业':'已计订单'),v:Math.min(fixed,counted)},
        {key:'affected' as const,text:affected||'新增订单',v:Math.max(0,counted-fixed-released)},
        {key:'held' as const,text:restricted?'仍指定':hypothetical?'未计入':deduction==='原厂锁定'?'客户指定':deduction,v:restricted?locked:ledger?original-volume:removed}
      ].filter(row=>row.v>.0001).map(x=><button key={x.key} className={'legend-'+x.key} onClick={()=>onSource?.(x.key)}
        onMouseMove={e=>{if(e.movementX||e.movementY)onInspect?.(x.key)}} onMouseLeave={()=>onInspect?.(undefined)} disabled={!onSource}>
          <i/><Type>{x.text}</Type><b><Type>{num(x.v,3)} {sector.unit}</Type></b>
      </button>)}
      {released>.0001&&<button disabled className="legend-released"><i/>需放开 <b>{num(released,3)} {sector.unit}</b></button>}
      <span><Type>每格 {num(unit,2)} {sector.unit}</Type></span>
    </div>
  </div>
}
