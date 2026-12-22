import {memo,useId,useMemo,useRef,useState} from 'react'
import type {KeyboardEvent,PointerEvent} from 'react'
import {ArrowRight,MoveHorizontal,RotateCcw} from 'lucide-react'
import type {StudyInputs} from '../../shared/types.ts'
import {classify} from '../../shared/study.ts'
import {breakpoint,coefficient} from '../../shared/study-question.ts'
import {num} from '../../shared/format.ts'
import {Type,Prose} from '../Type.tsx'
import {materialSound} from '../sounds.tsx'
import './caliper.css'

const span=598,start=55
const unitOf=(n:number)=>{
  const decade=10**Math.floor(Math.log10(n))
  return [1,2,2.5,5,10].find(k=>k*decade>=n)!*decade
}
export function scaleFor(d:StudyInputs){
  const b=breakpoint(d),flow=b===null
  const v=flow?d.flowMean:d.gdpEnd
  if(v==null||classify(d).kind==='待定')return
  const limit=b??0
  const unit=unitOf(Math.max(Math.abs(v-limit)/2.4,limit*.075,flow?2:.001))
  const left=flow?-unit*3:Math.max(0,Math.floor(limit/unit-3)*unit)
  const right=Math.max(left+6*unit,Math.ceil((Math.max(v,limit)+unit)/unit)*unit)
  const low=flow?left:Math.max(left,unit/100)
  const step=flow?Math.min(1,unit/20):unit/20
  const nice=(n:number)=>Number(n.toPrecision(12))
  const position=(n:number)=>start+span*(n-left)/(right-left)
  const count=Math.round((right-left)/unit)
  const captions=Array.from({length:count+1},(_,i)=>({value:nice(left+i*unit),x:position(left+i*unit)}))
  return {low,right,left,step,limit,v,flow,unit,position,count,captions,nice}
}
type Measure=NonNullable<ReturnType<typeof scaleFor>>
// Single-stroke numerals engraved into the rule keep their counters open
// when the instrument is small and system font smoothing is disabled.
const cipher:Record<string,string>={
 '0':'M3 0C-.6 0-.8 10 3 10S6.6 0 3 0Z',
 '1':'M.8 2.1 3.4 0V10M1.2 10H5.5',
 '2':'M.3 2.2C1-1.1 5.6-.6 5.6 2.5 5.6 4.8 2.2 6.6 0 10H6',
 '3':'M.35 1.4C1.4-.8 5.55-.4 5.55 2.15 5.55 4 4 4.8 2 4.8 4.1 4.8 6 5.55 6 7.35 6 10.3 1.8 10.9 .1 8.6',
 '4':'M4.6 10V0L-.2 6.7H6.5',
 '5':'M5.8 0H1.1L.45 4.75C1.7 3.5 5.9 3.15 5.9 6.7 5.9 10.35 1.95 11 .25 8.7',
 '6':'M5.45 .4C2.15-.9 .1 2 .1 6.5 .1 10.8 5.9 11.4 5.9 6.97 5.9 3.6 1.9 3.17 .18 5.95',
 '7':'M0 0H6C3.8 3.8 2.9 6.7 2.55 10',
 '8':'M3 4.8C-.5 3.8-.5 0 3 0S6.5 3.8 3 4.8C-1.2 6-1 10 3 10S7.2 6 3 4.8Z',
 '9':'M.7 9.6C3.9 10.95 5.9 8.1 5.9 3.4 5.9-.9 0-1.15 0 3.1 0 6.5 4.2 6.9 5.9 4',
 '-':'M0 5H6','.':'M2.95 9.8H3.25',
}
function Engraving({x,n,count,index}:{x:number,n:number,count:number,index:number}){
  const label=String(+n.toFixed(4))
  const size=Math.min(1.1,span/count/(label.length*10.5))
  const width=(8.7*label.length-2.5)*size
  const left=Math.max(47,Math.min(661-width,x-width/2))
  if(label.length>8)return null
  return <g transform={`translate(${left} 43) scale(${size})`} stroke="#3a3928" fill="none" strokeWidth={index===0||index===count?.9:1.04} strokeLinecap="round" strokeLinejoin="round">
    {Array.from(label).map((c,i)=><path key={i} d={cipher[c]} transform={'translate('+i*8.7+' 0)'}/>)}
  </g>
}
const Screws=memo(function Screws({id}:{id:string}){
  return <>{[0,1].map(j=><g key={j} transform={`translate(${j?680:28} 68)`}>
    <circle cy="1.4" r="8.2" fill="#ffe3ab" opacity=".63"/>
    <circle r="8.2" fill="#3c301f"/><circle r="7.7" fill={'url(#'+id+'pin)'}/>
    <circle r="6.3" fill="none" stroke="#a37c46" strokeWidth=".75"/>
    <g transform={`rotate(${j?65:-23})`}>
      <rect x="-5.8" y="-1" width="11.6" height="2.1" rx="1" fill="#5f4b34"/>
      <path d="M-5.5 1.2H5.5" stroke="#ffefbb" strokeWidth=".7"/>
    </g>
  </g>)}</>
})
function Inlay({id,measure:m}:{id:string,measure:Measure}){
  const ticks=Array.from({length:m.count*10+1},(_,i)=>i)
  const link=(n:string)=>'url(#'+id+n+')'
  const division=m.position(m.limit)
  return <>
    <defs>
      <linearGradient id={id+'case'} x1="0" y1="0" x2="0" y2="1">
        {['#3c6959','#cce0bd','#9bbc9d','#377665','#205848','#194438','#113832','#4e7c69','#18362d'].map((c,i)=><stop key={i} offset={[0,.034,.059,.075,.26,.73,.87,.944,1][i]} stopColor={c}/>)}
      </linearGradient>
      <linearGradient id={id+'fibres'} x1=".1" x2=".91" y1="0" y2=".7">
        <stop stopColor="#ffdca8" stopOpacity=".36"/><stop offset=".07" stopColor="#fff4bc" stopOpacity="0"/><stop offset=".32" stopColor="#fff4bc" stopOpacity=".36"/><stop offset=".39" stopColor="#fff4bc" stopOpacity=".25"/><stop offset=".65" stopColor="#fff" stopOpacity="0"/><stop offset=".92" stopColor="#fff4bd" stopOpacity=".35"/><stop offset="1" stopColor="#fdf9ea" stopOpacity="0"/>
      </linearGradient>
      <linearGradient id={id+'insert'} x1="0" x2="0" y1="0" y2="1">
        {['#7e6e4b','#ded2ac','#f5eac7','#fffcde','#f9f3da','#e1d5ac','#968260'].map((c,i)=><stop key={i} offset={[0,.058,.115,.42,.69,.94,1][i]} stopColor={c}/>)}
      </linearGradient>
      <linearGradient id={id+'brass'}>
        {['#886337','#f4c782','#fff4c2','#d5a261','#bb8642','#dfaf6a','#fae7a2','#ebc78f','#9e7236'].map((c,i)=><stop key={i} offset={[0,.045,.17,.35,.52,.6,.82,.93,1][i]} stopColor={c}/>)}
      </linearGradient>
      <linearGradient id={id+'pin'} x1=".1" x2=".95" y1=".09" y2=".85">
        <stop stopColor="#d29a4b"/><stop offset=".18" stopColor="#f3cf82"/><stop offset=".33" stopColor="#fff1bd"/><stop offset=".46" stopColor="#c9924a"/><stop offset=".65" stopColor="#986431"/><stop offset="1" stopColor="#eac982"/>
      </linearGradient>
      <linearGradient id={id+'shelf'} x1="0" x2="0" y1="0" y2="1">
        {['#153127','#082b22','#3c6d56','#244d40','#1d4736','#082d24','#859e75'].map((c,i)=><stop key={i} offset={i/6} stopColor={c}/>)}
      </linearGradient>
      <linearGradient id={id+'glass'} x1="0" y1="1" x2=".95" y2=".2">
        <stop stopColor="#799283" stopOpacity=".2"/><stop offset=".16" stopColor="white" stopOpacity=".47"/>
        <stop offset=".22" stopColor="white" stopOpacity=".08"/><stop offset=".67" stopColor="#fbfff9" stopOpacity=".06"/>
        <stop offset=".69" stopColor="white" stopOpacity=".68"/><stop offset=".84" stopColor="white" stopOpacity=".19"/><stop offset="1" stopColor="#6e8877" stopOpacity=".2"/>
      </linearGradient>
      <pattern id={id+'hair'} width="6" height="4" patternUnits="userSpaceOnUse"><path stroke="#95763b" strokeOpacity=".18" d="M0 .5H6m-6 2h6" strokeWidth=".37"/><path stroke="#fff" strokeOpacity=".57" d="M0 2H6" strokeWidth=".34"/></pattern>
      <pattern id={id+'satin'} width="2.25" height="3" patternUnits="userSpaceOnUse"><path d="M.5 0V3" stroke="#6f4e2f" strokeWidth=".64" opacity=".6"/><path d="M1.35 0V3" stroke="#ffefc6" strokeWidth=".7" opacity=".85"/></pattern>
      <filter id={id+'shade'} x="-20%" y="-65%" width="140%" height="230%"><feGaussianBlur stdDeviation="3.35"/></filter>
      <filter id={id+'soft'} x="-25%" y="-40%" width="150%" height="180%"><feGaussianBlur stdDeviation="1.6"/></filter>
    </defs>
    <rect x="12" y="36" width="686" height="77" rx="14" fill="#564430" opacity=".2" filter={link('shade')}/>
    <rect x="9" y="31" width="690" height="79" rx="12.4" fill="#14352b" stroke="#263d30" strokeWidth=".9"/>
    <rect x="9" y="26" width="690" height="80" rx="12" fill={link('case')} stroke="#425a48" strokeWidth=".8"/>
    <rect x="11" y="29" width="686" height="72" rx="10" fill="none" stroke="#b4d2a7" strokeOpacity=".68" strokeWidth=".75"/>
    <path d="M26 29.6H682M21 102.5H685" fill="none" stroke="#082922" strokeWidth=".65"/>
    <rect x="42" y="36" width="624" height="60" rx="5.1" fill="#062d25" stroke="#6e9f7e" strokeWidth=".8"/>
    <rect x="44" y="38" width="620" height="55.7" rx="3.4" fill={link('insert')} stroke="#916943" strokeWidth=".7"/>
    <rect x="44" y="38" width="620" height="55.7" rx="3.4" fill={link('hair')}/>
    <rect x="44" y="38" width="620" height="55.7" rx="3.4" fill={link('fibres')}/>
    <path d="M47 39.6H661M46 92.5H662" fill="none" stroke="#fffbe5" strokeWidth=".8"/>
    <rect x="47" y="68" width="614" height="10" rx="5" fill={link('shelf')}/>
    <path d="M54 73H654" stroke="#ffffd3" strokeOpacity=".4" strokeWidth=".9"/>
    <path d={`M55 73H${division}`} stroke="#e19f52" strokeWidth="2.5"/>
    <path d={`M${division} 73H653`} stroke="#62be9e" strokeWidth="2.5"/>
    <g fill="none" stroke="#544f3b">
      {ticks.map(i=>{
        const x=start+span*i/(m.count*10)
        const h=i%10===0?10:i%5===0?7:3.8
        return <path d={`M${x} 66.8v-${h}M${x} 79.6v${h*.94}`} key={i} strokeWidth={i%10?.68:1.15} strokeOpacity={i%10?.74:.91}/>
      })}
    </g>
    <g fill={link('brass')} stroke="#6a532b" strokeWidth=".65">
      {[15,673].map(x=><g key={x}><rect x={x} y="34" width="20" height="6.5" rx="1.7"/><rect x={x} y="92" width="20" height="6.5" rx="1.7"/></g>)}
    </g>
    <Screws id={id}/>
    {m.captions.map(({x,value},i)=><Engraving key={i} x={x} n={value} count={m.count} index={i}/>)}
    <g transform={`translate(${division} 0)`}>
      <path d="M0 23V101" stroke="#a03f23" strokeWidth="1.65" strokeDasharray="2 1.5"/>
      <path d="M-17.5 11q0-3.2 3-3.2h29q3 0 3 3.2v17l-5 3H5L0 37l-5-6h-8l-5-3Z" fill="#713816" opacity=".19" transform="translate(0 2.4)" filter={link('soft')}/>
      <path d="M-17 8H17V27L12 30H5L0 36L-5 30H-12L-17 27Z" fill="#974618" stroke="#742e16" strokeWidth=".8"/>
      <path d="M-14 27H-4L0 31L4 27H14M-16 11H16" stroke="#ffd496" fill="none"/>
      <circle cy="19" r="3" fill="#fff6ce"/>
    </g>
  </>
}
const Rail=memo(Inlay)
function Cursor({id,x}:{id:string,x:number}){
  const f=(name:string)=>'url(#'+id+name+')'
  return <g transform={`translate(${x} 0)`} className="caliper-index">
    <path d="M-22 25H23V117H-22Z" fill="#162f22" opacity=".23" transform="translate(3 3)" filter={f('shade')}/>
    <path d="M-21.5 22.5v84h43v-84Zm3 7.7h37v64h-37Z" fill={f('brass')} fillRule="evenodd" stroke="#93673b" strokeWidth=".75"/>
    <rect x="-18.4" y="28" width="36.8" height="68" fill={f('glass')} stroke="#fff9d9" strokeWidth=".65"/>
    <path d="M0 32V93" stroke="#a32e16" strokeWidth="1.25"/>
    <path d="m-4 91 4-6 4 6Z" fill="#903f20" stroke="#944e2d" strokeWidth=".5"/>
    <path d="M-18.2 30V90M18.2 38V90" stroke="#6f532c" opacity=".68"/>
    <rect x="-22.3" y="20.5" width="44.6" height="8.9" rx="2" fill={f('brass')} stroke="#72522b" strokeWidth=".8"/>
    <path d="M-20 22H20" stroke="#ffefbf" strokeWidth=".75"/>
    <path d="M-3.2 25l3.2 4 3.2-4Z" fill="#72411f"/>
    <g className="caliper-grip">
      <rect x="-23" y="95" width="46" height="23.8" rx="4" fill="#704f2b" stroke="#523617"/>
      <rect x="-23.4" y="92.4" width="46.8" height="23.7" rx="3.8" fill={f('brass')} stroke="#87633c"/>
      <rect x="-20" y="97.1" width="40" height="10" rx="1.5" fill={f('satin')}/>
      <path d="M-19.5 95H19.5M-20 107.9H20" stroke="#fff0bc" strokeWidth="1.05"/>
      <path d="M-20 96H20M-21 112H21" stroke="#885724" strokeWidth=".7"/>
      <path d="M-22 109H22V112H-22Z" fill="#fffbe7" opacity=".26"/>
    </g>
  </g>
}

export function Caliper({base,data,change,small=false,assumed=false}:{base:StudyInputs,data:StudyInputs,change:(d:StudyInputs)=>void,small?:boolean,assumed?:boolean}){
  const {firmStart,firmEnd,gdpStart,gdpEnd,flowMean}=base
  const measure=useMemo(()=>scaleFor(base),[firmStart,firmEnd,gdpStart,gdpEnd,flowMean,base.firstYear,base.lastYear])
  const id='c'+useId().replace(/\W/g,'')
  const pointer=useRef<number>(-1),last=useRef({at:0,pos:-1})
  const [drag,setDrag]=useState(false)
  const current=classify(data)
  if(!measure)return <div className="rule-missing"><Type>{current.short}。先补齐这一项，才能找到分界。</Type></div>
  const {position,nice,flow,step,limit,low,left,right}=measure
  const measured=flow?data.flowMean!:data.gdpEnd!
  const touched=measured!==measure.v
  const amount=(x:number)=>num(x,Math.abs(x)<.1?7:5)+(flow?'':' 亿元')
  const value=(x:number)=>flow&&x>0?'+'+amount(x):amount(x)
  const x=position(measured)
  const point=flow?'人口净流均值':data.lastYear+' 年 GDP'
  const handle=(v:number,byTick=false)=>{
    const next=Math.min(right,Math.max(low,v))
    if(next===measured)return
    const stamp=performance.now(),pos=Math.floor(next/measure.unit*2)
    if((measured>limit)!==(next>limit)){
      materialSound.cue('gate')
      last.current={at:stamp,pos}
    }else if(byTick||stamp-last.current.at>135&&pos!==last.current.pos){
      materialSound.cue('latch')
      last.current={at:stamp,pos}
    }
    change({...base,[flow?'flowMean':'gdpEnd']:next})
  }
  const locate=(ev:PointerEvent<SVGSVGElement>)=>{
    const bounds=ev.currentTarget.getBoundingClientRect()
    const x=(ev.clientX-bounds.left)*708/bounds.width
    const raw=left+(x-start)/span*(right-left)
    handle(Math.abs(x-position(limit))<5?limit:nice(Math.round(raw/step)*step))
  }
  function control(ev:KeyboardEvent){
    const distance=ev.shiftKey?step*5:step
    const target=({ArrowLeft:measured-distance,ArrowDown:measured-distance,ArrowRight:measured+distance,ArrowUp:measured+distance,Home:low,End:right,PageUp:measured+measure!.unit,PageDown:measured-measure!.unit} as Record<string,number>)[ev.key]
    if(target==null)return
    ev.preventDefault()
    handle(nice(target),true)
  }
  const lock=position(limit)*100/708
  const above=nice(limit+(measure.v>limit&&measure.v-limit<=step*1.01?2:1)*step)
  const tied=current.factor==='ability'?current.capacity===0:measured===0
  const v=flow?measured:current.capacity
  return <section className={'caliper'+(small?' small':'')+(drag?' sliding':'')+(touched?' altered':'')}>
    <div className="caliper-top">
      <div><span><Type>{point}</Type></span><strong><Type>{value(measured)}</Type></strong></div>
      <div><span><Type>{flow?'规上企业数变化':'单位企业产出变化'}</Type></span>
        <strong className={(flow?current.growth:v)!<0?'rate-negative':''}><Type>{coefficient(flow?current.growth:v)}</Type></strong>
        <em><Type>年均对数变化</Type></em>
      </div>
      <div className="caliper-verdict" aria-live="polite"><span><Type>{touched||assumed?'试算结果':'县域初判'}</Type></span><strong key={current.kind}><Type>{current.kind}</Type></strong></div>
    </div>
    <div className="caliper-scale">
      <div className="caliper-tip" style={{left:lock+'%'}}><Type>分界 {amount(limit)}</Type></div>
      <svg viewBox="0 0 708 136" role="slider" tabIndex={0} aria-label={'试算'+point}
        aria-orientation="horizontal" aria-valuemin={low} aria-valuemax={right} aria-valuenow={measured}
        aria-valuetext={value(measured)+'，'+current.kind} onKeyDown={control}
        onPointerDown={e=>{
          if(e.button!==0||pointer.current!==-1)return
          materialSound.ready()
          pointer.current=e.pointerId
          e.currentTarget.setPointerCapture(e.pointerId)
          setDrag(true);locate(e)
        }}
        onPointerMove={e=>{if(e.pointerId===pointer.current)locate(e)}}
        onLostPointerCapture={e=>{if(pointer.current===e.pointerId){setDrag(false);pointer.current=-1}}}>
        <Rail id={id} measure={measure}/><Cursor id={id} x={x}/>
      </svg>
    </div>
    <div className="caliper-controls">
      <button className="dial-home" disabled={!touched} onClick={()=>handle(measure.v,true)}>{touched?<><RotateCcw size={14}/><Type>{assumed?'恢复提问值':'恢复原值'} {value(measure.v)}</Type></>:<><MoveHorizontal size={15}/><Type>拖动游标试算</Type></>}</button>
      <div>
        <button aria-label={'试算分界 '+amount(limit)} onClick={()=>handle(limit,true)} aria-pressed={tied}><Type>{flow?'回到 0':'刚好持平'}</Type></button>
        <button aria-label={'试算高于分界 '+amount(above)} onClick={()=>handle(above,true)} aria-pressed={measured===above}><Type>试试 {value(above)}</Type></button>
      </div>
    </div>
    <p className="caliper-reading"><Prose>{flow?
      <>规上企业数未增加。人口净流均值{tied?'为零':measured>0?'转为正值':'为负'}，先查{current.kind==='过流型'?'投产与流失':'存量盘活'}。</>:
      <>规上企业从 <b>{num(data.firmStart)}</b> 家到 <b>{num(data.firmEnd)}</b> 家。GDP 从 <b>{num(data.gdpStart,4)}</b> 亿到 <b>{num(measured,5)}</b> 亿元，单位企业产出{tied?'刚好持平，仍属依附型。':v!>0?'也在增长。':'却下降了。'}</>}</Prose></p>
  </section>
}
