import {memo} from 'react'
import {Ramp,refPaint} from './Truck.tsx'

const row=(n:number)=>Array.from({length:n},(_,i)=>i)
export const Depot=memo(function Depot({id,name,empty}:{id:string,name:string,empty:boolean}){
  const p=(key:string)=>refPaint(id+key)
  return <g fill="none" strokeLinejoin="round">
    <defs>
      <Ramp id={id+'wall'} colors={['#ede8d5','#fffbdf','#e3e0ca','#cfcebb']}/>
      <Ramp id={id+'shutter'} y colors={['#446a5b','#678a76','#77978c','#4f7f72']}/>
      <Ramp id={id+'awning'} y colors={['#7eb49e','#308775','#006e64','#044739']}/>
      <Ramp id={id+'foot'} y colors={['#9e9d82','#a6a58b','#838576','#c9bea1']}/>
      <Ramp id={id+'shadow'} y colors={['#103b3c','#385246','#49584e','#7a806a']}/>
      <Ramp id={id+'ledge'} y colors={['#f6eec9','#d6cdb2','#ada890']}/>
      <linearGradient id={id+'shade'} x1="0" x2=".87" y1="0" y2=".5"><stop stopColor="#132e25" stopOpacity=".39"/><stop offset="1" stopColor="#10281e" stopOpacity=".07"/></linearGradient>
      <g id={id+'post'}>
        <path d="M-7 0L7 0L4 -2L-4 -2Z" fill="#816c41"/>
        <path d="M-4 -1L-3.5 -30Q0 -33 3.5 -30L4 -1Z" fill="#edaf35" stroke="#785e32" strokeWidth=".82"/>
        <path d="M-3.6 -21L3.7 -25V-20L-3.6 -16ZM-4 -10L4 -14V-9L-4 -5Z" fill="#273c36"/>
        <path d="M-2 -27V-2" stroke="#ffeb96" opacity=".57" strokeWidth="1.38"/>
      </g>
    </defs>
    <path d="M-30 214V186L197 174L284 201L174 220Z" fill={p('shade')}/>
    <rect x="-3" y="47" width="173" height="147" fill={p('wall')} stroke="#848465" strokeWidth=".8"/>
    <path d="M170 47L208 37V178L170 194Z" fill="#9aaa94" stroke="#849276" strokeWidth=".93"/>
    {row(8).map(i=><path key={i} d={'M'+(172+i*4.81)+' '+(49-i*1.9)+'v'+(137-i*.7)} stroke="#6f846e" strokeWidth="1.72" opacity=".58"/>)}
    <path d="M171 78L202 68V113L171 123Z" fill="#355d55" stroke="#e7dcb9" strokeWidth="2.11"/>
    <path d="M171 87L202 77M171 100L202 90M171 112L202 102M186 75L186 117" stroke="#799980" strokeWidth="2.2"/>
    <path d="M-5 53L25 32H210L174 53Z" fill="#5a9b83"/>
    {row(27).map(i=><path key={i} d={'M'+(i*7.4-12)+' 51l33 -18'} stroke="#abcfb2" opacity=".66" strokeWidth=".94"/>)}
    <path d="M-5 51H175V62H-5Z" fill={p('awning')}/>
    <path d="M174 51L210 32V45L174 62Z" fill="#245e51"/>
    <path d="M0 63L171 63V67L0 76Z" fill="#675234" opacity=".22"/>
    <path d="M-2 96H166V116H-2Z" fill="#acb3a0"/>
    <path d="M171 167L208 153V179L171 194Z" fill="#677768"/>
    <rect x="-6" y="167" width="177" height="27" fill="#416957"/>
    <rect x="16" y="105" width="132" height="87" fill={p('shadow')} stroke="#2a463c" strokeWidth="3"/>
    <rect x="23" y="118" width="43" height="32" fill="#729a8d"/>
    {row(5).map(k=><rect key={k} x={25+k*8.1} y="120" height="29" width="6.4" fill="#aec9ac"/>)}
    <path d="M23 129H66M23 136H66M23 143H66" stroke="#4e766a" strokeWidth="1.94"/>
    {row(12).map(i=><g key={i} transform={'translate('+(17+24*(i%4))+' '+(177-Math.floor(i/4)*16)+')'}>
      <rect width="23" height="15" fill={i%3?'#ad8351':'#b59765'} stroke="#776241" strokeWidth=".44"/>
      <path d="M11 0V7" stroke="#e1bc79" strokeWidth="3"/>
      <rect x="3.3" y="7" width="5" height="4" fill="#e5d399"/>
    </g>)}
    <g>
      <rect x="16" y="104" width="133" height={empty?87:22} fill={p('shutter')}/>
      {row(empty?21:5).map(i=><g key={i} transform={'translate(16 '+(105+i*4.06)+')'}>
        <path d="M0 0H132" stroke="#315a52" strokeWidth="1.6"/>
        <path d="M0 1.15H132" stroke="#99bcab" strokeWidth=".89"/>
      </g>)}
    </g>
    <path d="M13 104V193M151 104V193" stroke="#254d43" strokeWidth="5.3"/>
    <rect x="-4" y="191" width="176" height="4" fill="#93967d"/>
    <path d="M-4 194H171L162 209H-4Z" fill={p('foot')}/>
    <path d="M-4 197H169M-4 207H164" stroke="#d3cda3"/>
    <path d="M-5 91H162L176 102H-5Z" fill="#528775"/>
    {row(26).map(i=><path key={i} d={'M'+(i*6.8-12)+' 90l15 12'} stroke="#8bb8a4" strokeWidth="1.25"/>)}
    <path d="M0 101H174V109H0Z" fill={p('awning')}/>
    <path d="M174 101L163 91L196 79L199 85L174 101V108L199 94V85" fill="#265c52"/>
    <path d="M2 102H174" stroke="#d5e7bd" strokeWidth="1.05"/>
    <rect x="15" y="66" width="134" height="23" rx="1.5" fill={p('ledge')} stroke="#b8b291" strokeWidth=".61"/>
    <rect x="16" y="67" width="132" height="20" rx="1" fill="#185d4c" stroke="#59866b" strokeWidth=".72"/>
    <text x="82" y="82" letterSpacing="2" fill="#fef6d6" fontWeight="700" fontFamily="Noto Sans SC Variable,sans-serif" textAnchor="middle" fontSize="14">{name.slice(0,8)}</text>
    {[21,143].map(x=><circle key={x} cx={x} cy="77" r="1.28" fill="#e4b866"/>)}
    <rect x="157" y="119" width="10" height="16" rx="1.7" fill="#264339"/>
    <circle cx="162" cy="123" r="2.5" fill={empty?'#ff985d':'#573a27'}/>
    <circle cx="162" cy="130" r="2.5" fill={empty?'#355a48':'#80ffbe'}/>
    <use href={'#'+id+'post'} x="156" y="200"/>
    <use href={'#'+id+'post'} x="7" y="200"/>
  </g>
})
