import {useId} from 'react'

/** A file, a surveying instrument and a water gate, with a common brass rim. */
export type Office='info'|'strategy'|'decision'
export const offices={info:'产业信息助手',strategy:'产业研判智能体',decision:'招商决策智能体'}
export function Emblem({office,size=46}:{office:Office,size?:number}){
 const id='engrave'+useId().replace(/[^a-zA-Z\d]/g,'')
 const url=(s:string)=>'url(#'+id+s+')'
 const file=office==='info',map=office==='strategy'
 const colors=file?['#518190','#214b5a','#153447']:map?['#479786','#0f574c','#083931']:['#ac713b','#754122','#522918']
 return <svg aria-hidden="true" width={size} height={size} viewBox="-40 -40 80 80" className="office-emblem">
   <defs>
     <linearGradient id={id+'rim'} x1="0" y1="0" x2=".73" y2="1">
     {['#765637','#ffe8aa','#ac803e','#f9df9b','#897139','#d5b475','#796438'].map((s,i)=><stop key={i} offset={i/6} stopColor={s}/>)}
     </linearGradient>
     <radialGradient id={id+'dial'} cx=".34" cy=".18" r=".86">
       {colors.map((s,i)=><stop key={i} offset={i/2} stopColor={s}/>)}
     </radialGradient>
     <linearGradient id={id+'light'} x2=".17" y2=".95"><stop stopColor="#fffce4"/><stop offset=".54" stopColor="#f6d694"/><stop offset="1" stopColor="#fff3c3"/></linearGradient>
     <radialGradient id={id+'shade'}><stop stopColor="#192e28" stopOpacity=".41"/><stop offset=".79" stopColor="#192e28" stopOpacity=".22"/><stop offset="1" stopColor="#192e28" stopOpacity="0"/></radialGradient>
   </defs>
   <ellipse cy="5" cx="1" rx="39" ry="35" fill={url('shade')}/>
   <circle cy="1" r="34.3" fill="#746342"/>
   <circle r="34" fill={url('rim')}/>
   <circle r="31.7" fill={url('dial')} stroke="#314438" strokeWidth="1.1"/>
   <circle r="28" fill="none" stroke="#fff0b8" strokeWidth=".86" opacity=".78"/>
   <path d="M-31 -1A31 31 0 0 1 31 -1" fill="none" stroke="#fffce4" strokeWidth="1" opacity=".59"/>
   <g stroke={url('light')} strokeWidth="2.1" strokeLinejoin="round" strokeLinecap="round" fill="none">
     {file?<g transform="rotate(-6)">
       <path d="M-16 -14H-5L-1 -10H15V15H-16Z" fill="#244451"/>
       <path d="M-11 -7V-16H10V-7M-16 14L-12 -6H19L15 15H-16" fill="#376471"/>
       <path d="M-9 -3H13M-5 3H7M-6 7H4"/>
     </g>:map?<>
       <path d="M-20 6L-6 -11L7 4L13 -4L20 6M-9 -7L-5 -3L-1 -6"/>
       <circle cx="9" cy="-12" r="3.3" fill={url('light')}/>
       {[0,6].map(k=><path key={k} d="M-17 9Q-12 5 -5 8T7 9T18 8" transform={'translate(0 '+k+')'}/>)}
     </>:<>
       <circle r="17" strokeWidth="1.5"/>
       {Array.from({length:12},(_,i)=><path key={i} d="M0 -18V-21" strokeWidth="1.4" transform={'rotate('+30*i+')'}/>)}
       <g className="office-needle"><path d="M-11 15L-4 -4 12 -16 4 4Z" fill={url('light')}/><path d="M-10 14L-4 -3 4 3Z" fill={colors[2]}/><circle r="3.4" fill="#a47235" stroke="#fff2c8"/></g>
     </>}
   </g>
 </svg>
}

export function Clip(){
 const id='fasten'+useId().replace(/\W/g,'')
 return <svg className="folio-clasp" viewBox="0 0 73 132" aria-hidden="true">
   <defs>
     <linearGradient id={id} x1="0" y1=".5" x2="1" y2=".4">{['#714931','#cb9246','#f3d693','#ae733b','#f9e2ae','#915730','#d7ae65','#805936'].map((x,i)=><stop key={i} offset={i/7} stopColor={x}/>)}</linearGradient>
   </defs>
   <g fill="none" strokeLinecap="round" transform="rotate(11 35 67)">
     {['#522e1680','#674325','url(#'+id+')','#ffe8ae'].map((s,i)=><path key={i} d="M57 38V29C57 4 16 4 16 31V99C16 124 48 124 48 99V40C48 24 25 24 25 41V91" stroke={s} strokeWidth={[8,6.4,5.4,1.1][i]} transform={['translate(1.7 2.9)','','','translate(-1.1 -.65)'][i]}/>)}
   </g>
 </svg>
}
