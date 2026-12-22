import {memo,useId} from 'react'
import type {Industry} from '../../shared/types.ts'
import {PackageArt} from './Package.tsx'
import {goods,CottonShirt} from './CargoModels.tsx'
import {stockShape} from './Stock.tsx'

function Flange({id,variant}:{id:string,variant:number}){
  const steel='url(#'+id+'s)',edge='url(#'+id+'e)'
  const count=variant%2?6:8
  return <>
    <defs>
      <linearGradient id={id+'s'} x1=".24" x2=".78" y1=".1" y2=".94">
        {['#e3eeec','#f6fbf3','#8eabae','#476272','#e0ebea','#9aafb0','#f7faf4'].map((c,i)=><stop key={i} offset={i/6} stopColor={c}/>)}
      </linearGradient>
      <linearGradient id={id+'e'}>
        {['#314853','#6d8588','#e4edeb','#b3c6c8','#4c6871','#394e59','#9cbbbc','#4e6d72','#1d3143'].map((c,i)=><stop key={i} offset={i/8} stopColor={c}/>)}
      </linearGradient>
      <g id={id+'lathe'}>
        <path d="M-34 0V10A34 20 0 0 0 34 10V0Z" fill={edge} stroke="#325563" strokeWidth=".65"/>
        {[2,5,8].map(k=><path d={'M-34 '+k+'a34 20 0 0 0 68 0'} key={k} stroke="#d3e3d9" strokeWidth=".7" opacity=".6"/>)}
        <ellipse rx="34" ry="20" fill={steel} stroke="#4c6770" strokeWidth=".9"/>
        <ellipse rx="31.7" ry="18.4" stroke="#fff" strokeWidth=".7"/>
        <ellipse rx="26.4" ry="15.5" stroke="#556c74" strokeWidth=".65"/>
        <ellipse rx="28.6" ry="16.7" stroke="#fff" strokeWidth=".53"/>
        {Array.from({length:count},(_,i)=>{
          const a=(i-.5)/count*Math.PI*2
          return <g key={i} transform={`translate(${Math.cos(a)*26} ${Math.sin(a)*15})`}>
            <ellipse rx="3.6" ry="2.34" fill="#143744" stroke="#f2fffb" strokeWidth=".96"/>
            <ellipse rx="2.5" ry="1.31" cy=".2" fill="#30495d"/>
          </g>
        })}
      </g>
    </defs>
    <ellipse cx="37" cy="67" rx="32" ry="9" fill="#142b2d23"/>
    <use href={'#'+id+'lathe'} transform="translate(34 41)"/>
    <use href={'#'+id+'lathe'} transform="translate(37 31)"/>
    <g transform="translate(37 19)">
      <path d="M-21 0V12a21 12 0 0 0 42 0V0Z" fill={edge} stroke="#36535b" strokeWidth=".58"/>
      <ellipse rx="21" ry="12" fill={steel} stroke="#2e4c52" strokeWidth=".74"/>
      <ellipse rx="19.2" ry="10.5" stroke="#fff" strokeWidth=".85"/>
      <ellipse rx="14" ry="8" fill={edge} stroke="#667f83" strokeWidth="1.8"/>
      <ellipse rx="11.8" ry="6.4" cy=".55" fill="#25414a"/>
      <path d="M-13 1q13 12 26 0" stroke="#dbe9db" strokeWidth=".9"/>
    </g>
    <path d="M9 16L14 12L18 11L14 10L13 5L12 10L7 12L12 12Z" fill="#f7db9c"/>
  </>
}
function FreightBox({id,cold}:{id:string,cold:boolean}){
  const c=cold?['#286982','#539ab2','#adcfda','#e8f9fc']:['#85643c','#bb8956','#e6bd88','#fff9e7']
  return <>
    <defs>
      <linearGradient id={id+'wall'} x1=".2" x2=".82" y1="0" y2="1"><stop stopColor={c[2]}/><stop offset=".4" stopColor={c[1]}/><stop offset="1" stopColor={c[0]}/></linearGradient>
      <linearGradient id={id+'edge'} x1="0" y1="0" x2="0" y2="1"><stop stopColor="#45606b"/><stop offset=".48" stopColor={c[0]}/><stop offset=".88" stopColor={c[1]}/><stop offset="1" stopColor="#344b52"/></linearGradient>
    </defs>
    <path d="M2 62L46 75L71 61L28 51Z" fill="#193e3830"/>
    <path d="M4 24L23 14L67 21L47 33Z" fill={c[3]} stroke={c[0]} strokeWidth=".8"/>
    <path d="M4 24L47 33V72L4 61Z" fill={'url(#'+id+'wall)'} stroke={c[0]}/>
    <path d="M47 33L67 21V60L47 72Z" fill={'url(#'+id+'edge)'} stroke={c[0]}/>
    {[0,28].map(y=><path key={y} d={`M4 ${29+y}l43 9 20 -12`} stroke={c[3]} strokeWidth="1.8"/>)}
    {[0,4,8,12].map(x=><path key={x} d={`M${51+x} ${39-x*.6}V${62-x*.6}`} stroke={c[2]} strokeWidth="1.6"/>)}
    <path d="M9 26V62M42 32V70" stroke="#d7e8e5" strokeWidth="2.93"/>
    <path d="M9 26V62M42 32V70" stroke="#fffbe3" strokeWidth=".61"/>
    <path d="M6 23L23 15L65 22L47 32Z" fill={c[2]}/>
    <path d="M23 28L40 18L49 19L31 30L31 37L23 35Z" fill="#f6d49f"/>
    <g transform="translate(25.6 48.7) skewY(13)" stroke={c[3]} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {cold?Array.from({length:6},(_,k)=><path key={k} d="M0 0V-11M-3.2 -8.8L0 -5.5L3.2 -8.8" transform={'rotate('+k*60+')'}/>):<path d="M-9 8H9M-5 4V-8L-9 -4M-5 -8L-1 -4M5 4V-8L1 -4M5 -8L9 -4"/>}
    </g>
  </>
}
// A shared shape vocabulary for a customer's request, the decision shelf
// and the small-batch workbench. The industry itself supplies the labels.
export const ProductMark=memo(function ProductMark({sector,index=0,size=42}:{sector:Industry,index?:number,size?:number}){
  const id='item'+useId().replace(/\W/g,'')
  const shape=stockShape(sector)
  if(shape==='film'&&/包装|制袋|复合膜/.test(sector.name+sector.line))return <PackageArt index={index} size={size}/>
  return <svg className="bag-art article-art" width={size} height={size*1.14} viewBox="0 0 72 80" fill="none" aria-hidden="true">
    {goods(sector)==='textile'?<CottonShirt id={id} variant={index}/>:shape==='metal'?<Flange id={id} variant={index}/>:<FreightBox id={id} cold={/冷|低温|冷链/.test(sector.name+sector.line)}/>}
  </svg>
})
