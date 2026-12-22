import {memo,useId} from 'react'
import type {Chapter} from '../../shared/memory.ts'
import type {Industry} from '../../shared/types.ts'
import {Type} from '../Type.tsx'
import {Thing} from './Things.tsx'
import {Cord} from './Cord.tsx'
import {seed} from '../model/bank.ts'
import {count,url} from './materials.tsx'
import './envelope.css'

function Stud({id,x,y,angle}:{id:string,x:number,y:number,angle:number}){
  return <g transform={`translate(${x} ${y}) rotate(${angle})`} strokeLinejoin="round">
    <circle r="21" cx=".9" cy="3.3" fill="#593812" opacity=".31" filter={url(id+'blot')}/>
    <circle r="19.8" cy="2.2" fill="#2f453a"/>
    <circle r="19.8" fill={url(id+'leather')} stroke="#304738"/>
    <circle r="18" fill="none" stroke="#b4c6a2" strokeOpacity=".51" strokeWidth=".75"/>
    <circle r="15.5" fill="none" stroke="#e2c99a" strokeWidth="1.05" strokeDasharray="1.5 2.2" strokeLinecap="round" opacity=".63"/>
    <circle r="13.1" fill={url(id+'thread')} opacity=".64"/>
    <circle cy="1.3" r="9.5" fill="#0b281e" opacity=".58"/>
    <circle r="8.9" fill={url(id+'ring')} stroke="#805121" strokeWidth=".75"/>
    <circle r="7.7" stroke="#fcf4cc" strokeWidth=".65" fill="none"/>
    <circle r="5.7" stroke="#845524" strokeWidth="1.05" fill={url(id+'knob')}/>
    <ellipse cx="-1.4" cy="-1.2" rx="2" ry="1.3" fill="#ffedb0" opacity=".84"/>
    <path d="M-4.2 1.2Q-2.7 6.1 3.3 3.1" stroke="#efd18e" fill="none" strokeWidth=".6"/>
  </g>
}
const Paper=memo(function Paper({id}:{id:string}){
  const rnd=seed(1913)
  const gradients:Record<string,[string[],number,number]>={
    kraft:[['#c99e65','#e1bf83','#ebcd95','#e8c588','#d3a669'],.64,.91],
    flap:[['#efd39a','#f4deac','#eccf99','#ddb578','#c89752'],.25,1],
    pocket:[['#e1b77a','#f4db9e','#edd199','#e5c287','#d4a269'],.88,.62],
    tab:[['#87572e','#b0763d','#d2a464','#cb9153','#9b602e'],.31,.91],
    mask:[['#805a2f','#dfae6b','#ffdda3','#bf8e54','#855328'],.72,.55],
    ring:[['#704423','#ecbb6c','#fff3bd','#cd913d','#9b612e','#e9bc75','#fff2b5'],.8,.88],
    knob:[['#ffe4a0','#bd8745','#744521','#97632b'],.42,.94],
    leather:[['#658977','#275e50','#164c40','#0a362e','#416c57'],.77,.87],
    fibre:[['#f7eac8','#fff6d7','#f3e7c9','#e5cea2'],.44,.89],
    seam:[['#5e3417','#88592e','#be7c3b','#96612e','#7a5026'],1,.065]
  }
  return <defs>
    {Object.entries(gradients).map(([k,[r,x,y]])=><linearGradient key={k} id={id+k} x1=".01" y1=".02" x2={x} y2={y}>
      {r.map((c,i)=><stop key={i} stopColor={c} offset={i/(r.length-1)}/>)}
    </linearGradient>)}
    <filter id={id+'blot'} x="-24%" y="-40%" width="158%" height="205%"><feGaussianBlur stdDeviation="1.6"/></filter>
    <pattern id={id+'thread'} width="5.1" height="5.1" patternUnits="userSpaceOnUse" patternTransform="rotate(4)">
      <path d="M0 .3H5.1M0 2.3H5.1M.6 0V5.1" stroke="#734821" strokeOpacity=".24" strokeWidth=".35"/>
      <path d="M0 1H5.1M0 3H5.1M2 0V5.1M4 0V5.1" stroke="#fff6d7" strokeOpacity=".46" strokeWidth=".5"/>
    </pattern>
    <pattern id={id+'vellum'} width="117" height="97" patternUnits="userSpaceOnUse">
      <path d="M0 0H117V97H0Z" fill={url(id+'thread')} opacity=".89"/>
      {count(163).map(i=>{
        const x=117*rnd(),y=97*rnd(),a=rnd()*.47
        return <path key={i} d={`M${x} ${y}l${rnd()*3-.9} ${rnd()*2-1}`} stroke={rnd()>.51?'#b88850':'#fef7ce'} strokeWidth={a+.21} opacity={rnd()*.55+.12} strokeLinecap="round"/>
      })}
    </pattern>
    <path id={id+'fold'} d="M29 113Q29 108 35 108H425Q431 108 431 115L423 178Q422 184 416 185L250 212Q230 215 210 212L44 185Q38 184 37 178Z"/>
    <path id={id+'edge'} d="M29 187L81 187L93 188H153Q160 188 165 194L170 199Q174 204 180 204H279Q286 204 290 199L295 193Q300 188 307 188H383L397 187H431V373Q431 381 421 381H39Q29 381 29 372Z"/>
  </defs>
})
const Back=memo(function Back({id}:{id:string}){
  return <svg className="envelope-back" viewBox="0 0 460 410" fill="none" aria-hidden="true">
    <Paper id={id}/>
    <rect x="30" y="109" width="401" height="276" rx="7" fill="#8b6336"/>
    <rect x="31" y="108" width="399" height="275" rx="6" fill={url(id+'kraft')} stroke="#966238" strokeWidth=".85"/>
    <rect x="31" y="108" width="399" height="275" rx="6" fill={url(id+'vellum')}/>
    <path d="M31 119H430L410 144H48Z" fill="#684720" opacity=".23"/>
    <path d="M30 112L47 130V283L30 332ZM430 112L412 132V325L430 351Z" fill={url(id+'tab')}/>
    {count(3).map(i=><path key={i} d={`M${37+i*3} 126V360M${423-i*3} 126V360`} stroke="#663f1a" opacity=".35"/>)}
    {[0,1,2].map(i=><g key={i} transform={`rotate(${i===0?-.7:i===1?.8:-1} 230 166) translate(0 ${i*3})`}>
      <rect x="48" y="130" width="364" height="138" rx="3" fill={i===1?'#deca9d':'#f9eccf'} stroke="#b7814a"/>
      <path d="M55 136H405M55 142H405M55 150H405" stroke="#b5b69e" opacity=".7"/>
    </g>)}
  </svg>
})
const Lid=memo(function Lid({id}:{id:string}){
  return <svg className="envelope-lid" viewBox="0 0 460 410" fill="none" aria-hidden="true">
    <use href={'#'+id+'fold'} transform="translate(0 4)" fill="#744b22" opacity=".49" filter={url(id+'blot')}/>
    <use href={'#'+id+'fold'} transform="translate(0 1.7)" fill="#845224" stroke="#9c6330"/>
    <use href={'#'+id+'fold'} fill={url(id+'flap')} stroke="#b6884b"/>
    <use href={'#'+id+'fold'} fill={url(id+'vellum')}/>
    <path d="M36 113H424M41 180L216 209Q230 211 244 209L419 180" stroke="#fff4c4" opacity=".8" strokeWidth="1.2"/>
    <path d="M36 115H424" stroke="#a87b40" opacity=".38"/>
    <path d="M37 121 44 174 213 202Q230 205 247 202L416 174 423 121" stroke="#93602e" strokeWidth=".88" strokeDasharray="2.6 3.1" opacity=".74"/>
    <Stud id={id} x={230} y={185} angle={-13}/>
  </svg>
})
const Pocket=memo(function Pocket({id}:{id:string}){
  return <svg className="envelope-pocket" viewBox="0 0 460 410" fill="none" aria-hidden="true">
    <use href={'#'+id+'edge'} fill={url(id+'pocket')} stroke="#a76e3c"/>
    <use href={'#'+id+'edge'} fill={url(id+'vellum')}/>
    <path d="M31 188H154Q159 188 166 196L174 204Q178 205 181 205H280Q285 205 290 199L296 193Q300 189 305 189H429" stroke="#fff4c7" strokeWidth="1.6" opacity=".9"/>
    <path d="M30 216V373L43 362V216ZM430 203V376L415 362V204Z" fill="#b57431" opacity=".18"/>
    <path d="M34 191V369Q34 376 39 376H421Q426 376 426 369V193" stroke="#7b5426" opacity=".77" strokeWidth="1.1" strokeDasharray="2.7 2.85" strokeLinecap="round"/>
    <path d="M37 187V365Q37 372 42 372H415Q423 372 423 365V188" stroke="#fff6cd" opacity=".65"/>
    <path d="M38 369L71 344M424 371L391 344" stroke="#bc8a47" opacity=".44"/>
    <path d="M47 368H416M49 367H413" stroke="#956941" strokeWidth=".55" opacity=".47"/>
    <path d="M44 200V360M415 200V360" stroke="#a06931" strokeWidth=".6" opacity=".58"/>
    <g>
      <path d="M51 289Q132 291 181 289V356L51 358Z" fill="#71461b" opacity=".26" filter={url(id+'blot')}/>
      <path d="M51 286Q132 288 181 286V354L51 356Z" fill={url(id+'fibre')} stroke="#ba9c65" strokeWidth=".9"/>
      <path d="M55 290H177V350L55 351Z" stroke="#48907c" strokeWidth=".9"/>
      <path d="M55 312H177M55 333H177" stroke="#789f82" strokeWidth=".7"/>
      <path d="M51 286Q132 288 181 286V354L51 356Z" fill={url(id+'vellum')} opacity=".7"/>
    </g>
    <g fill="none" stroke="#377257" opacity=".55">
      {count(26).map(i=><path key={i} d={`M203 ${347+i*.56}Q268 ${308+i*1.6} 308 ${337+i*.43}T410 ${314+i*1.5}`} opacity={.38+.023*i} strokeWidth=".6"/>)}
    </g>
    <g stroke="#be8b4d" fill="none" strokeWidth="1.35"><path d="M336 303q5-4 10 0 1-6 6-6M279 323q4-3 7 0 1-4 5-4M360 314q5-3 9 0 2-5 6-5"/></g>
    <Stud id={id} x={230} y={257} angle={22}/>
  </svg>
})
export function Envelope({open,s,area,chapters,selected,choose,from,to,playhead}:{open:boolean,s:Industry,area:string,chapters:Chapter[],selected:number,choose:(n:number)=>void,from:string,to:string,playhead:number}){
  const id='folio'+useId().replace(/\W/g,'')
  const short=(str:string,n:number)=>str.length>n?str.slice(0,n-1)+'…':str
  return <div className={'envelope'+(open?' unbound':' shut')}>
    <div className="envelope-model">
      <Back id={id}/>
      <Lid id={id}/>
      <div className="packet-stack" aria-hidden={!open} inert={!open}>
        {chapters.map((chapter,i)=>{
          const ix=i-(chapters.length-1)*.5
          return <button key={chapter.id} aria-label={'查看交接物 · '+chapter.tab+' '+chapter.heading} aria-pressed={selected===i}
            className={'packet-card part-'+chapter.kind} onClick={()=>choose(i)} style={{'--pos':ix,'--i':i} as React.CSSProperties}>
            <span className="packet-ink"><Type>{chapter.tab}</Type></span>
            <span className="packet-art"><Thing s={s} chapter={chapter} playhead={selected===i?playhead:0}/></span>
          </button>
        })}
      </div>
      <Pocket id={id}/>
      <Cord id={id} open={open}/>
      <div className="envelope-label" aria-hidden="true"><span><Type>{short(area,9)}</Type></span><b><Type>{short(s.name,8)}</Type></b><span><Type>随附 {chapters.length} 份记录</Type></span></div>
      <div className="envelope-seal" aria-hidden="true"><i>{open?'已交接':'待交接'}</i></div>
      <div className="envelope-names" aria-hidden="true"><Type>{short(from,6)}　交　{short(to,6)||'　　 '}</Type></div>
    </div>
  </div>
}
