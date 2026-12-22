import {memo} from 'react'
import type {Industry} from '../../shared/types.ts'
import {ProductMark} from '../model/ProductMark.tsx'
import {stockShape} from '../model/Stock.tsx'
import {amber,Block,blue,brass,enamel,graphite,green,MillLight,paint,Panel,Post,Roller,Rule,seq,steel,xyz} from './MillParts.tsx'

function Conveyor({id}:{id:string}){
  return <g>
    <path d="M-59 40L-14 22L178 96L132 114Z" fill="#123e31" opacity=".13"/>
    {[13,48,167,202].map(x=>[38,74].map(y=><g key={x+y*.1}>
      <Block x={x-1} y={y-1} z={1} w={8} d={8} h={2.6} tone={graphite}/>
      <Block x={x} y={y} z={3} w={5} d={5} h={15} tone={steel}/>
    </g>))}
    <Block x={9} y={33} z={17} w={207} d={50} h={6.5} tone={blue}/>
    {seq(29).map(i=><Roller id={id} x={13+i*7.12} y={35} z={23} d={46} r={3.34} key={i}/>)}
    <Block x={9} y={81} z={20} w={207} d={2.7} h={6.4} tone={steel}/>
    <Rule p={[9,84,25]} q={[216,84,25]} c="#365953" w={.6}/>
    {seq(16).map(k=><g key={k} transform={xyz(14+13*k,84,23)}>
      <circle r=".9" fill="#345255"/><circle r=".35" cy="-.36" fill="#dae2c4"/>
    </g>)}
  </g>
}

function Stock({id,s}:{id:string,s:Industry}){
  const shape=stockShape(s)
  return <g>
    {shape==='film'?<>
      <Rule p={[39,40,26]} q={[80,40,26]} c="#45b297" w={3}/>
      <path d="M-1 4.7L43 21L9 35L-35 18Z" fill={paint(id+'pond')} stroke="#e1ddae" strokeWidth=".6" opacity=".93"/>
      {seq(5).map(i=><Rule key={i} p={[39+i*8,41,26]} q={[39+i*8,74,26]} c="#fdf0b5" w={.9}/>)}
      <Roller id={id} x={31} y={40} z={41.2} r={16.7} d={36} style="pond" end/>
      <Roller id={id} x={31} y={76} z={41} r={4.8} d={6} style="gold"/>
      <g transform={xyz(31,76,41.2)+' matrix(1 -.389 0 1 0 0)'}>
        <path d="M6 -16.25H33M9 -13H35M13 -11.6H33" stroke="#e7f5db" strokeWidth=".68" opacity=".67"/>
        {[5,9,30].map(x=><path key={x} d={`M${x} -16.4C${x+6} -14 ${x+12} -5 ${x+13} 5.8`} stroke="#ffe5a4" strokeWidth=".96" opacity=".9"/>)}
      </g>
      <Block x={23} y={77} z={2} w={16} d={5.5} h={8} tone={graphite}/>
      <Block x={27} y={77} z={9} w={7} d={5} h={33} tone={enamel}/>
      <g transform={xyz(31,82,41)}>
        <circle r="6.3" fill="#234b49" stroke="#678678"/>
        <circle r="4.4" fill={paint(id+'rim')}/>
        <circle r="2" fill="#244f4a"/>
      </g>
    </>:<>
      {[25,51].map((x,i)=><g key={i} transform={xyz(x,57,26)}>
        <g transform="translate(-13 -25)"><ProductMark sector={s} index={i} size={26}/></g>
      </g>)}
    </>}
  </g>
}
export const JointBatch=memo(function JointBatch({id,s,on,count}:{id:string,s:Industry,on:boolean,count:number}){
  const shape=stockShape(s)
  const work=shape==='film'?green:blue
  return <>
    <ellipse cx="56" cy="73" rx="143" ry="42" fill={paint(id+'shadow')}/>
    <Block x={69} y={17} z={1} w={77} d={75} h={19} tone={graphite}/>
    <Block x={73} y={19} z={17} w={70} d={14} h={48} tone={work}/>
    <Block x={86} y={12} z={50} w={40} d={24} h={16} tone={enamel}/>
    <Conveyor id={id}/>
    <Stock id={id} s={s}/>
    <Roller id={id} x={134} y={34} z={42} d={45} r={13} style={shape==='film'?'pond':'cyan'} end/>
    <Block x={71} y={75} z={3} w={79} d={18} h={30} tone={work}/>
    <Block x={71} y={78} z={31} w={12} d={15} h={33} tone={work}/>
    <Block x={139} y={76} z={31} w={11} d={17} h={33} tone={work}/>
    <Panel x={82} y={89} z={56}>
      <rect width="57" height="25" fill={on?'#386a69':'#345656'} stroke="#193e3c" strokeWidth="2.4"/>
      {[0,1].map(i=><rect key={i} x={1.7+i*28.3} y="1.6" width="25.4" height="21.8" rx="1.5" fill="#74a89d" opacity={on?.53:.22} stroke="#ecefab" strokeWidth=".57"/>)}
      <path d="M1 21L6 3H12L5 22M35 22L43 3H48L40 22M14 18L20 3H21.5L15 18" fill="#c4e5d8" opacity=".42"/>
      <path d="M1 18H56M3 5H54" stroke="#c7ce98" strokeWidth=".6"/>
      <path d="M25 10v5M31 10v5" stroke="#eed695" strokeWidth="1.65"/>
      {on&&<path d="M3 19H54" stroke="#e1de88" strokeWidth="1.5" className="press-scan"/>}
    </Panel>
    <Block x={68} y={20} z={56} w={84} d={74} h={14} tone={work}/>
    <Block x={69} y={21} z={69.5} w={82} d={72} h={3} tone={enamel}/>
    <Block x={79} y={30} z={72} w={54} d={38} h={4.2} tone={work}/>
    {seq(12).map(i=><Rule key={i} p={[83+i*4,35,76.3]} q={[83+i*4,62,76.3]} c="#143e3f" w={1.3}/>)}
    <Rule p={[80,75,72.7]} q={[138,75,72.7]} w={.7} c="#91b3aa"/>
    <Rule p={[70,94.8,61.7]} q={[144,94.8,61.7]} w={2.8} c="#f4c579"/>
    <Panel x={72} y={94} z={30}>
      <rect width="75" height="26" rx="1.2" fill="#e0e7dc" stroke="#164740" strokeWidth="1.2"/>
      <rect x="2" y="4" width="31" height="19" fill="none" stroke="#aac0b8"/>
      <rect x="36" y="4" width="36" height="19" fill="none" stroke="#98aba3"/>
      {seq(5).map(i=><path key={i} d={`M8 ${9+2*i}h17M43 ${9+2*i}h19`} stroke="#668783" strokeWidth=".94"/>)}
      <path d="M27 4v3M67 4v3" stroke="#33645c" strokeWidth="1.62"/>
    </Panel>
    <MillLight x={143} y={30} z={72} id={id} on={on}/>
    <Block x={148} y={68} z={32} w={8} d={15} h={29} tone={steel}/>
    <Block x={150} y={71} z={43} w={9} d={15} h={18} tone={graphite}/>
    <Panel x={159.5} y={86} z={59} side>
      <rect width="12" height="9" fill={on?'#9adab7':'#79978f'}/>
      <path d="M3 7v-2M5 7V3M7 7V4M9 7V2" stroke="#276257" strokeWidth="1.25"/>
      <circle cx="3" cy="12" r="1.1" fill="#f1c475"/><circle cx="9" cy="12" r="1.1" fill="#f2f5ea"/>
    </Panel>
    {seq(Math.min(count,3)).map(i=><g key={i} transform={xyz(164+i*17,57,28)}><g className="carried-item" style={{animationDelay:(i*.135)+'s'}}>
      <g transform="translate(-10 -24)"><ProductMark sector={s} index={i} size={22}/></g>
    </g></g>)}
  </>
})
