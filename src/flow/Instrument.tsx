import {useId} from 'react'
import type {Family} from '../../shared/flows.ts'
import {palette} from './brush.ts'

/** Three small engraved marks for population, investment and invention. */
export function Spool({k}:{k:Family}){
 const p=palette[k],id=useId().replace(/\W/g,'')+'flow'
 return <svg viewBox="0 0 48 48" width="38" height="38" aria-hidden="true" className={'flow-seal '+k}>
   <defs><linearGradient id={id} x2=".91" y2="1"><stop stopColor={p.tip}/><stop offset=".45" stopColor={p.rim}/><stop offset=".88" stopColor={p.pale}/><stop offset="1" stopColor={p.glow}/></linearGradient></defs>
   <g fill="none" stroke={'url(#'+id+')'} strokeWidth="1.5" strokeLinecap="round">
   {k==='people'?<>
     {Array.from({length:6},(_,i)=><path key={i} d={`M4 ${31+i*.8}C16 ${1+i*5},28 ${50-i*5},44 ${13+i*.8}`} opacity={1-i*.085}/>)}
     <circle cx="11" cy="16" r="2.6" fill={p.pale}/><circle cx="35" cy="33" r="2.3" fill={p.pale}/><circle cx="22" cy="11" r="1.7" fill={p.pale}/>
   </>:k==='capital'?<>
     {[0,1,2,3].map(i=><ellipse key={i} cx="24" cy={31-i*4} rx="15.2" ry="7.3" opacity={.64+i*.1}/>)}
     <ellipse cx="24" cy="14.1" rx="15.2" ry="7.3" strokeWidth="2"/><ellipse cx="24" cy="14.1" rx="8" ry="3.4" fill={p.rim+'55'}/>
   </>:<>
     {[0,1,2].map(i=><ellipse key={i} cx="24" cy="24" rx="19.3" ry="7.8" transform={'rotate('+(22+i*60)+' 24 24)'}/>)}
     <circle cx="24" cy="24" r="3" fill={p.tip}/><circle cx="39.4" cy="30" r="1.9" fill={p.pale}/>
   </>}
   </g>
 </svg>
}
export function Compass(){
 const uid=useId().replace(/\W/g,'')+'rose'
 return <svg className="od-rose" viewBox="-55 -65 110 119" aria-hidden="true">
   <defs>
    <radialGradient id={uid+'well'} cx=".34" cy=".3" r=".72"><stop stopColor="#255055"/><stop offset=".8" stopColor="#081e26"/><stop offset="1" stopColor="#06141a"/></radialGradient>
    <linearGradient id={uid} x1=".22" y1=".1" x2=".82" y2="1"><stop stopColor="#fff5cc"/><stop offset=".3" stopColor="#d9b37c"/><stop offset=".48" stopColor="#87694a"/><stop offset=".7" stopColor="#bab993"/><stop offset=".9" stopColor="#fff2c5"/><stop offset="1" stopColor="#ad8d60"/></linearGradient>
   </defs>
   <circle r="48" fill={'url(#'+uid+'well)'} stroke={'url(#'+uid+')'} strokeWidth="1.8"/>
   <circle r="44.5" stroke="#ecd9a8" opacity=".54" strokeWidth=".8" fill="none"/>
   <circle r="36" stroke="#57837d" strokeWidth=".6" fill="none"/>
   <g stroke="none" fill="#e1e3c3">{Array.from({length:60},(_,i)=><rect key={i} x={i%5?-.5:-.87} y="-43" width={i%5?1:1.74} height={i%5?3:6.8} transform={'rotate('+i*6+')'}/>)}</g>
   <g fill="#80aba7" opacity=".44">{[45,135,225,315].map(a=><path key={a} d="M-4 0 L0 -25 4 0Z" transform={'rotate('+a+')'}/>)}</g>
   <g fill={'url(#'+uid+')'}><path d="M-31 0L2 -5 31 0 1 5Z"/><path d="M0 -33L7 0 0 34 -7 0Z"/></g>
   <path d="M0 -33L0 -7 -7 0Z" fill="#ffedb2"/><path d="M0 -33L0 -7 7 0Z" fill="#e09b50"/>
   <path d="M0 34V6L-7 0Z" fill="#81a99e"/><path d="M0 34V6L7 0Z" fill="#346568"/>
   <circle r="6" fill="#082e33" stroke={'url(#'+uid+')'} strokeWidth="2"/>
   <circle r="2.6" fill={'url(#'+uid+')'}/>
   <path stroke="#f6e9c8" fill="none" strokeWidth="2" d="M-4 -51V-62L4 -51V-62"/>
 </svg>
}
