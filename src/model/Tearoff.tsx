import { memo,useId } from 'react'
import { Check, ClipboardList } from 'lucide-react'
import { Type } from '../Type.tsx'
import { num } from '../../shared/format.ts'
import './tearoff.css'

const safe=(s:string)=>'mz'+s.replace(/[^a-z0-9]/gi,'')
export const DeskDate=memo(function DeskDate({date,ink='jade'}:{date:string,ink?:'red'|'jade'|'amber'|'blue'}){
  const id=safe(useId())+'date'
  const colors={jade:['#164a43','#459481','#167163','#153c34'],red:['#8d3423','#dc7654','#be5533','#883120'],amber:['#90612c','#e1aa54','#c68a37','#8a5224'],blue:['#2c5361','#5c94a4','#377085','#224957']}[ink]
  return <svg className="desk-date" viewBox="-3 -2 66 69" aria-hidden="true">
    <defs>
      <linearGradient id={id+'paper'} x1="0" y1="0" x2=".69" y2="1">
        <stop stopColor="#fffef7"/><stop offset=".49" stopColor="#fffdf6"/><stop offset=".91" stopColor="#f3ecda"/><stop offset="1" stopColor="#ded2b3"/>
      </linearGradient>
      <linearGradient id={id+'top'} x1="0" y1="1" x2=".81" y2="0">
        <stop stopColor={colors[0]}/><stop offset=".26" stopColor={colors[2]}/><stop offset=".57" stopColor={colors[1]}/><stop offset="1" stopColor={colors[2]}/>
      </linearGradient>
      <linearGradient id={id+'hinge'} x1="0" y1="0" x2=".2" y2=".99">
        {['#343633','#c4bfb0','#fffff9','#726e63','#313332','#a49783','#403b36'].map((stopColor,i)=><stop stopColor={stopColor} offset={i/6} key={i}/>)}
      </linearGradient>
      <linearGradient id={id+'shade'} x1=".5" y1="0" x2=".5" y2="1"><stop stopColor="#452914" stopOpacity=".2"/><stop offset="1" stopColor="#a87b47" stopOpacity="0"/></linearGradient>
    </defs>
    <rect x="4" y="10" width="53" height="52" rx="5.4" fill={colors[0]}/>
    <rect x="5" y="10" width="51" height="50.5" rx="4" fill="#bdab8d"/>
    {[59.2,57.7,56.2].map((y,i)=><path key={i} d={`M5 ${y-7} V${y-3}q0 3 4 3H51Q55 ${y} 55 ${y-4}V${y-7}`} fill="#f5ebd8" stroke="#bba98b" strokeWidth=".7"/>)}
    <path d="M5 15Q5 9 10 9H50Q55 9 55 15V46Q55 50 51 52L47 54H9Q5 54 5 50Z" fill={'url(#'+id+'paper)'} stroke="#c7bda5" strokeWidth=".68"/>
    <path d="M55 46Q54 50 46 48Q49 51 47 54Q53 54 55 46Z" fill="#fefdf7" stroke="#d4cbb3" strokeWidth=".7"/>
    <path d="M4 22V11Q4 6 9 6H51Q56 6 56 11V22Z" fill={'url(#'+id+'top)'} stroke={colors[0]} strokeWidth=".74"/>
    <path d="M5 12V10Q5 7 9 7H51Q55 7 55 10" stroke="white" strokeOpacity=".34" strokeWidth="1.2" fill="none"/>
    <rect x="5" y="22" width="50" height="5" fill={'url(#'+id+'shade)'}/>
    <path d="M6 20.5H54" stroke="white" strokeOpacity=".36" strokeWidth=".8" strokeDasharray="1.1 1.1"/>
    {[14,46].map(x=><g key={x} transform={'translate('+x+' 0)'}>
      <ellipse rx="3.3" ry="2.35" cy="11.4" fill="#202520" stroke="#fff" strokeWidth=".75" strokeOpacity=".79"/>
      <path d="M-3 6C-4 -1 1 -1 1 5V11.5" stroke="#342e26" strokeWidth="3.75" strokeLinecap="round" fill="none"/>
      <path d="M-3 6C-4 -1 1 -1 1 5V11.5" stroke={'url(#'+id+'hinge)'} strokeWidth="3" strokeLinecap="round" fill="none"/>
      <path d="M-2.3 2.7Q.5 0 .5 6V10" stroke="#fffde5" strokeWidth=".59" strokeLinecap="round" fill="none"/>
    </g>)}
    <text textAnchor="middle" x="30" y="17" fontFamily="Segoe UI,sans-serif" fill="#fffdf3" fontSize="12" fontWeight="700" letterSpacing=".55">{date.slice(5,7)}</text>
    <text textAnchor="middle" x="30" y="46.3" fontFamily="Segoe UI,sans-serif" fill={colors[3]} fontSize="26" fontWeight="700" letterSpacing="-1.3">{date.slice(8,10)}</text>
  </svg>
})

export const ParkModel=memo(function ParkModel({power,space}:{power?:number,space?:number}){
  const id=safe(useId())+'mill'
  const on=power!=null&&power>=0
  const available=space!=null&&space>=0
  return <svg className="yard-trace" viewBox="0 0 114 80" aria-hidden="true" fill="none">
    <defs>
      <linearGradient id={id+'tile'} x1="0" y1=".5" x2=".24" y2="1"><stop stopColor="#439181"/><stop offset="1" stopColor="#25645b"/></linearGradient>
      <linearGradient id={id+'front'} x1=".4" y1="0" x2=".62" y2="1"><stop stopColor="#b8c5ae"/><stop offset=".38" stopColor="#f5f0db"/><stop offset="1" stopColor="#e9dfc9"/></linearGradient>
      <linearGradient id={id+'glass'} x1="0" y1=".3" x2="1" y2=".8"><stop stopColor="#c4eadd"/><stop offset=".4" stopColor="#568886"/><stop offset="1" stopColor="#235852"/></linearGradient>
      <g id={id+'poplar'}>
        <path d="M0 0V-12" stroke="#64573b" strokeWidth="1.6" />
        <ellipse cy="-15" rx="4.6" ry="10" fill="#366755"/>
        <ellipse cx="-1" cy="-17" rx="3.8" ry="8" fill="#689665"/>
        <ellipse cx="-2" cy="-19" rx="2.4" ry="5.3" fill="#a1bc6d"/>
      </g>
    </defs>
    <g transform="translate(-3 1)">
      <path d="M4 59L45 40L109 55L63 76Z" fill="#acbfa8" opacity=".68"/>
      <path d="M4 57L45 38L109 53L63 74Z" fill="#c5d5bb"/>
      <path d="M5 57L70 39L111 53L63 74Z" fill="#e2e8d9"/>
      <path d="M9 55L68 71L107 54" stroke="white" strokeWidth="1.6"/>
      <use href={'#'+id+'poplar'} transform="translate(39 43) scale(.92)"/>
      <use href={'#'+id+'poplar'} transform="translate(45 43) scale(.67)"/>
      <use href={'#'+id+'poplar'} transform="translate(100 52) scale(1.02)"/>
      <g stroke="#35594f" strokeWidth="1.35" strokeLinejoin="round" strokeLinecap="round">
        <path d="M14 54L22 10L30 54M19.4 25L25.7 33L16 46L30 54M25 25L18 34L28.5 46L14 54"/>
        <path d="M10 29H34L22 23L10 29M12 19H32L22 13L12 19"/>
        <path d="M11 29V32M33 29V32M13 19V22M31 19V22" strokeWidth="2.2" stroke="#846742"/>
        <path d="M0 16Q6 22 13 22M0 27Q6 32 11 32M31 22Q55 41 70 19M33 32Q50 45 63 36" strokeWidth=".8"/>
      </g>
      <path d="M34 55L62 65L99 51L68 44Z" fill="#637866" opacity=".35"/>
      <path d="M34 32L65 42V63L34 54Z" fill={'url(#'+id+'front)'}/>
      <path d="M65 42L85 30L95 34V53L65 63Z" fill="#92aca0"/>
      <path d="M29 33L62 43L82 30L49 21Z" fill={'url(#'+id+'tile)'}/>
      <g stroke="#add4c2" strokeWidth=".7" opacity=".78">
        {Array.from({length:10},(_,k)=><path d={`M${32+3*k} ${33.5+.9*k}l20 -12`} key={k}/>)}
      </g>
      <path d="M49 21L66 19L98 28L82 30Z" fill="#88b9ab"/>
      <path d="M61 43L82 30L98 28L97 31L83 33L65 45Z" fill="#387b6f"/>
      <path d="M29 33L62 43L62 45L29 35Z" fill="#104f48"/>
      <path d="M49 21L82 30L98 28M31 33L61 42.5" stroke="#d6e8d2" strokeWidth=".86"/>
      <path d="M35 51L64 60V63L35 54Z" fill="#a3b6af"/>
      <path d="M39 40L48 42V57L39 54Z" fill={available?'#41665b':'#928d79'}/>
      <path d="M39 40L48 42V52L39 49Z" fill="#aec1b4"/>
      {[42,44,46,48].map(y=><path d={`M39 ${y}l9 2`} stroke="#576e66" strokeWidth=".72" key={y}/>)}
      {[51,56,69,75,81,87].map((x,i)=>{
        const y=i<2?46+(x-51)*.26:47-(x-69)*.4
        return <path key={x} d={`M${x} ${y}l4 ${i<2?1.1:-1.3}v5l-4 ${i<2?-1.1:1.3}Z`} fill={on&&i%2?'#f7d283':'url(#'+id+'glass)'} stroke="#f4f6df" strokeWidth=".65"/>
      })}
      <g transform="translate(86 18)">
        <path d="M-7 -9L7 -7L9 6L1 12L-7 7Z" fill="white" stroke="#ffefcb"/>
        <path d="M1 -8L-5 2H0L-1 9L6 -1H1.4L4 -8Z" fill={on?'#e6a13c':'#9ba59e'}/>
      </g>
      <use href={'#'+id+'poplar'} transform="translate(27 58) scale(.9)"/>
      <use href={'#'+id+'poplar'} transform="translate(34 61) scale(.58)"/>
      <use href={'#'+id+'poplar'} transform="translate(95 58) scale(.68)"/>
    </g>
  </svg>
})

export const Stamp=memo(function Stamp({word}:{word:string}){
  const id=safe(useId())+'seal'
  // The same tiny chips stay in the ink when switching versions.
  let seed=9770071
  const rnd=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
  return <svg className="dry-stamp" viewBox="0 0 100 48" aria-hidden="true" fill="none">
    <defs>
      <mask id={id}><rect width="100" height="48" fill="#fff"/>
        {Array.from({length:74},(_,i)=><path key={i} d={`M${(rnd()*94+3).toFixed(2)} ${(rnd()*42+3).toFixed(2)}l${(.36+rnd()*1.95).toFixed(1)} -.4`} strokeWidth={.62+rnd()*1.27} stroke="#121212" strokeLinecap="round" opacity={rnd()*.73+.27}/>)}
      </mask>
    </defs>
    <g mask={'url(#'+id+')'} stroke="currentColor">
      <rect x="4" y="4" width="92" height="40" rx="3" strokeWidth="2.6"/>
      <rect x="7.6" y="7.6" width="84.8" height="32.8" rx=".85" strokeWidth=".94"/>
      <text x="51" y="32.2" fill="currentColor" strokeWidth=".3" textAnchor="middle" fontSize="23.5" fontWeight="750" fontFamily="var(--serif)" letterSpacing="2.6">{word}</text>
    </g>
    <path d="M4 24v-7M11 3H28M91 44H72" stroke="currentColor" strokeWidth="3.3" strokeLinecap="round"/>
  </svg>
})
function Strike(){
  return <svg preserveAspectRatio="none" className="ink-strike" viewBox="0 0 220 15" aria-hidden="true">
    <path fill="currentColor" d="M1 9.3C37 9 116 4 213 3.4Q224 4.3 217 5.1C199 5.7 149 5.2 68 9.3Q22 11 4 11.2Z"/>
    <path stroke="currentColor" opacity=".71" fill="none" strokeWidth=".76" d="M7 11.9C116 7 131 5.5 210 5.8M9 8C30 7.1 58 7 88 5.8"/>
  </svg>
}
type Props={
  title:string,second:string,seal:string,warning:boolean,stamp:boolean,when?:string,
  onAgenda:()=>void,onBasis:()=>void,stable:string,power?:number,space?:number,kept:number,park?:boolean
}
export function DecisionPair({title,second,seal,warning,stamp,when,onAgenda,onBasis,stable,power,space,kept,park}:Props){
  return <div className="decision-pair" aria-live="polite">
    <button onClick={onAgenda} className={'tearoff '+(warning?'stopped':'')} aria-label={title+' · '+seal}>
      {when?<DeskDate date={when}/>:<ClipboardList className="tearoff-list" size={27}/>}
      <div className="ticket-summary">
        <strong>{warning?<del><Type>{title}</Type><Strike/></del>:<Type>{title}</Type>}</strong>
        <small><Type>{second}</Type></small>
      </div>
      <span className="ticket-end">{stamp?<Stamp word={seal}/>:<span className="ticket-planned"><Type>{seal}</Type></span>}</span>
    </button>
    <button className="yard-slip" onClick={onBasis} aria-label={stable}>
      {park?<ParkModel space={space} power={power}/>:<div className="kept-badge">{kept}</div>}
      <div className="ticket-summary">
        <strong><Type>{park?stable:'保留 '+kept+' 条依据'}</Type></strong>
        <small><Type>{park?'厂房余 '+num(space,2)+' ㎡　电力余 '+num(power,2)+' kVA':stable}</Type></small>
      </div>
      <div className="keep-end"><Check size={15}/><Type>保留</Type></div>
    </button>
  </div>
}
