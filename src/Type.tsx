import { Children, cloneElement, isValidElement, Fragment, memo, useLayoutEffect, useRef } from 'react'
import { smoothLine,composeRun,needsCoverage } from './ink.ts'
import type { Industry } from '../shared/types.ts'
import { TradeArt } from './model/CargoModels.tsx'
import { presets } from '../shared/catalog.ts'

// A few Windows remote desktops render type as single-bit masks. Rasterize
// selected display copy at twice the density on those desktops only.
const smooth=needsCoverage()
const Line=memo(function Line({value}:{value:string}){
  const ref=useRef<HTMLSpanElement>(null)
  useLayoutEffect(()=>{if(ref.current)return smoothLine(ref.current,value)},[value])
  return <span ref={ref} className="fine-ink line-ink">{value}</span>
})
export function Type({children}:{children:React.ReactNode}){
  if(!smooth)return <>{children}</>
  if(typeof children==='string'||typeof children==='number')return <Line value={String(children)}/>
  if(Array.isArray(children)&&children.every(x=>typeof x==='string'||typeof x==='number'))return <Line value={children.join('')}/>
  return <span className="fine-ink"><span>{children}</span></span>
}
const PenRun=memo(function PenRun({value}:{value:string}){
  const ref=useRef<HTMLSpanElement>(null)
  useLayoutEffect(()=>{if(ref.current)return composeRun(ref.current,value)},[value])
  return <span ref={ref} className="pen-run">{value}</span>
})
export function Prose({children}:{children:React.ReactNode}){
  if(!smooth)return <>{children}</>
  return <>{Children.map(children,node=>{
    if(typeof node==='string'||typeof node==='number')return String(node).trim()?<PenRun value={String(node)}/>:node
    if(!isValidElement<{children?:React.ReactNode}>(node))return node
    if(node.type===Fragment||typeof node.type==='string'&&['b','strong','em','i','span','button','mark','small'].includes(node.type))return cloneElement(node,{},<Prose>{node.props.children}</Prose>)
    return node
  })}</>
}
export function InkControl({children}:{children:React.ReactNode}){
  if(!smooth)return <>{children}</>
  const out:React.ReactNode[]=[]
  let line=''
  function flush(){
    if(line.length)out.push(<Type key={'text-'+out.length}>{line}</Type>)
    line=''
  }
  for(const child of Children.toArray(children)){
    if(typeof child==='string'||typeof child==='number')line+=child
    else{flush();out.push(child)}
  }
  flush()
  return <>{out}</>
}
export function artwork(s?:Industry){
  const preset=presets.find(x=>x.name===s?.name)
  return preset?'/'+preset.id+'.png':undefined
}
export function Vignette({s,className=''}:{s:Industry,className?:string}){
  const src=artwork(s)
  return s?<span className={'vignette '+className}>{src?<img alt="" src={src} decoding="async" loading="lazy"/>:<TradeArt s={s}/>}</span>:null
}
