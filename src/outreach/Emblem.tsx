import {memo,useId} from 'react'
import type {Visit} from '../../shared/outreach.ts'
import type {Assessment} from '../../shared/analysis.ts'
import {num} from '../../shared/format.ts'
import {Material,url,SteelClip,count} from '../memory/materials.tsx'
import {Pouch} from '../press/pouch.tsx'
import {workFor} from '../press/prepare.ts'
import {Garden} from '../model/Garden.tsx'
import {Dial} from '../model/Dial.tsx'
import {Lorry} from '../freight/Truck.tsx'
import {Cast,stockShape} from '../model/Stock.tsx'
import {Measure} from './Measure.tsx'
import {OrderPad,Palette} from './Workshop.tsx'

function Calendar({a,id,item}:{a:Assessment,id:string,item:Visit}){
  const h=a.get(item.o,'slots').n
  const b=a.get(item.o,'batchHours').n
  return <g transform="translate(69 17) rotate(-7 60 66)">
    <rect x="2" y="9" width="134" height="124" rx="6" fill="#1d483e"/>
    <rect x="1" y="4" width="135" height="125" rx="6" fill={url(id+'brass')}/>
    {count(4).map(n=><rect key={n} x={4+n*.5} y={9-n} width="130" height="115" rx="3" fill={url(id+'paper')} stroke="#b6b299" strokeWidth=".67"/>)}
    <rect x="5" y="6" width="129" height="20" rx="1.8" fill={url(id+'book')}/>
    <text x="70" y="21" textAnchor="middle" fill="#f6eed8" fontFamily="Noto Serif SC Variable,serif" fontWeight="630" fontSize="10" letterSpacing="3">可调机时</text>
    <text x="69" y="61" textAnchor="middle" fontSize="34" fontWeight="700" fill="#203e36" fontFamily="Georgia, serif">{h!=null?num(h)+' h':'待核'}</text>
    <path d="M14 69H126" stroke="#989053" strokeWidth=".76"/>
    <g transform="translate(13 74)">{[0,1,2,3,4,5].map(i=><g key={i} transform={'translate('+i*19+' 0)'}>
      {count(3).map(j=><rect key={j} width="16" y={j*12} height="10" rx="1" stroke="#8c9d80" strokeWidth=".43" fill={i<a.slow.length&&j===0&&b&&h&&b*(i+1)<=h?'#60a180':'#e9eddf'}/>)}
    </g>)}</g>
    <g transform="translate(116 9) rotate(10)"><SteelClip id={id}/></g>
    <g transform="translate(17 8) rotate(-9)"><SteelClip id={id}/></g>
  </g>
}

export const Emblem=memo(function Emblem({a,item}:{a:Assessment,item:Visit}){
  const id='visit'+useId().replace(/\W/g,'')
  const shape=stockShape(a.s)
  const kind=item.role
  const power=a.resources[0]
  const jobs=a.s.name==='食品包装'&&kind==='provider'?workFor(a).slice(0,3):[]
  const room=kind==='park'&&power.available.n!=null&&power.need!=null
  if(room)return <div className="visit-instrument">
    <svg viewBox="0 0 240 190" aria-hidden="true" fill="none">
      <Material id={id}/>
      <g transform="rotate(-23 80 100)">
        {count(6).map(i=><g key={i} transform={'translate(0 '+(-8*i)+')'}>
          <ellipse cx="78" cy="147" rx="55" ry="31" stroke="#814423" strokeWidth="6.6"/>
          <ellipse cx="78" cy="145" rx="55" ry="31" stroke={url(id+'fibre')} strokeWidth="4.6"/>
        </g>)}
      </g>
      <path d="M62 139C13 151 25 181 86 177L173 177" stroke="#994625" strokeWidth="6" strokeLinecap="round"/>
      <path d="M62 138C13 150 25 180 86 176L173 176" stroke={url(id+'fibre')} strokeWidth="3.9" strokeLinecap="round"/>
      <rect x="168" y="173" width="30" height="7" fill={url(id+'brass')} stroke="#6c4129" strokeWidth=".73"/>
      <rect x="156" y="171" width="19" height="10" rx="1.5" fill={url(id+'nozzle')} stroke="#333f3d" strokeWidth=".79"/>
    </svg>
    <Dial supply={power.available.n!} draw={power.need!} max={Math.max(1,power.available.n!,power.need!)*1.19}/>
  </div>
  if(kind==='park'||kind==='project'&&shape==='film'||kind==='partner'&&!/印刷|膜|水性|油墨|试制/.test(item.evidence))return <div className="visit-factory"><Garden sector={a.s} working={a.verdict==='meet'}/></div>
  return <div className="visit-figure">
    <svg viewBox="0 0 240 190" aria-hidden="true" strokeLinejoin="round" fill="none">
      <Material id={id}/>
      <Cast id={id} shape={shape} sector={a.s}/>
      <ellipse cx="128" cy="164" rx="110" ry="18" fill={url(id+'shade')} opacity=".42"/>
      {kind==='buyer'?<OrderPad id={id} a={a} item={item}/>:kind==='partner'?<Palette id={id} high={/绿色|水性/.test(item.evidence)}/>:
        shape==='metal'?<Measure id={id}/>:shape==='freight'?<g transform="translate(7 37) rotate(-6 110 58) scale(1.119)">
          <Lorry tag={id} full label={item.o.name} seal={false} unitName={a.s.unit}/>
        </g>:<>
          <Calendar a={a} item={item} id={id}/>
          <g transform="translate(52 65) rotate(-9) scale(1.36)"><use href={'#'+id+'cedar'}/></g>
        </>}
    </svg>
    {jobs.map((job,i)=><Pouch job={job} key={job.id} className={'visit-sample sample'+i}/>)}
  </div>
})
