import {memo,useId} from 'react'
import type {Way} from '../../shared/horizon.ts'
import type {Industry} from '../../shared/types.ts'
import {Garden} from '../model/Garden.tsx'
import {MillDefs,MillBase,seq} from './MillParts.tsx'
import {JointBatch} from './JointBatch.tsx'
import {Retrofit} from './Retrofit.tsx'
export function Jib({ready}:{ready:boolean}){
 return <svg className="jib" viewBox="0 0 205 168" fill="none" aria-hidden="true">
   <g strokeLinejoin="round" strokeLinecap="round">
     <path d="M35 52L45 32L54 45M14 49L45 29L75 41M45 29L161 20" stroke="#54665e" strokeWidth="1.2"/>
     <path d="M37 117L37 49H49V110M14 50L190 15V26L14 61Z" stroke="#87572a" strokeWidth="3.7"/>
     <path d="M37 117L37 49H49V110M14 50L190 15V26L14 61Z" stroke="#efb558" strokeWidth="2.2"/>
     <g stroke="#b47835" strokeWidth="1.36">
       {seq(5).map(i=><path key={i} d={`M38 ${52+i*13}l10 11h-10l10 -11`}/>)}
       {seq(14).map(i=><path key={i} d={`M${16+i*12.4} ${51-i*2.45}l10 6.5 -2 -8.6 -8 11`}/>)}
     </g>
     <path d="M38 44L45 28L53 40Z" fill="#d99243" stroke="#8e5e30"/>
     <path d="M45 28V19" stroke="#eb9345" strokeWidth="3"/>
     <rect x="5" y="51" width="25" height="16" rx="1.3" fill="#bfa587"/>
     <path d="M6 52H30M6 55H30M6 58H30M6 61H30" stroke="#f0e5c5"/>
     <path d="M51 45L65 43L70 61L53 64Z" fill="#e8a143" stroke="#694424"/>
     <path d="M54 49L64 47L67 56L54 58Z" fill="#497378" stroke="#fff6da"/>
     <path d="M137 37V76M141 36V76" stroke="#344f45" strokeWidth="1.2"/>
     <path d="M134 75H144L141 81H137Z" fill="#d38a34" stroke="#67481f"/>
     <path d="M139 81Q144 88 138 88L135 86" stroke="#644b33" strokeWidth="2"/>
     {!ready&&<path d="M36 106h14" stroke="#956d31" strokeWidth="1.5"/>}
   </g>
 </svg>
}
export const Diorama=memo(function Diorama({which,s,on,count}:{which:Way,s:Industry,on:boolean,count:number}){
 const id='dia'+useId().replace(/\W/g,'')
 return <div className={'route-model model-'+which+(on?' at-date':'')} aria-hidden="true">
    <div className="desk-under"/>
    {which==='meet'?<div className="day-campus">
      <Jib ready={on}/>
      <Garden sector={s} working={on}/>
    </div>:<svg className="mill-figure" viewBox={which==='pilot'?'-124 -57 364 205':'-124 -81 364 229'} fill="none">
      <MillDefs id={id}/>
      <MillBase id={id}/>
      {which==='pilot'?<JointBatch id={id} s={s} on={on} count={count}/>:<Retrofit id={id} on={on}/>}
    </svg>}
 </div>
})
