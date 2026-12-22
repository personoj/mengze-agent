import {useId} from 'react'
import type {Assessment} from '../../shared/analysis.ts'
import {num,pct,unique} from '../../shared/format.ts'
import {initiative} from '../../shared/initiative.ts'
import {useDesk} from '../store.tsx'
import {Type} from '../Type.tsx'
import {ProductMark} from '../model/ProductMark.tsx'
import {Cast,stockShape,limit} from '../model/Stock.tsx'
import {Dial} from '../model/Dial.tsx'
import {ParkModel} from '../model/Tearoff.tsx'
import {materialSound} from '../sounds.tsx'
import './window.css'

export type Pick={selected?:string,hover?:string,choose:(id:string)=>void,peek:(id?:string)=>void}
export function WorkWindows({a,link}:{a:Assessment,link:Pick}){
  const {b,show}=useDesk()
  const batch=a.batchHours.n,hours=a.slots.n
  const pilot=a.pilot
  if(batch==null||batch<=0||hours==null||a.maxBatches==null)return null
  const participants=pilot?.participants??a.slow.map(w=>w.org.id)
  const plan=pilot?pilot.participants?.length??a.testBatches:a.testBatches
  const total=pilot?.plannedHours??plan*batch
  const count=a.maxBatches
  const target=Math.max(plan,count)
  const n=Math.min(target,8)
  const spare=hours-total
  const status=pilot?'计划用':'拟用'
  const positive=spare>=0
  const proof=()=>show({type:'calculation',proof:{
    title:'机时能排几批',value:(positive?'可排 ':'仅够 ')+num(count)+' 批',
    expression:num(hours,3)+' 小时 ÷ 每批 '+num(batch,3)+' 小时　·　'+status+' '+num(total,3)+' 小时',
    note:(pilot?'按已发起的试单核对。':'按 '+plan+' 批试算，'+(plan>participants.length?'其中 '+(plan-participants.length)+' 批待补。':'')+'排期仍待服务方确认。')+(positive?'扣除本轮还余 ':'按现有排班缺 ')+num(Math.abs(spare),3)+' 小时。机时够用也要核对旺季能否连续排产。',
    refs:unique([...(pilot?.refs||[]),...a.slots.refs,...a.batchHours.refs,...a.slow.flatMap(x=>x.refs)])}})
  function pick(id?:string){
    if(!id){proof();return}
    materialSound.cue('choose')
    if(pilot){show({type:'task',id:pilot.id});return}
    link.choose(id)
  }
  return <div className={'allocation-board '+(positive?'':'short')}>
    <button className="window-source" onClick={proof} aria-label="查看机时试算依据">
      <span><Type>{plan} 批 × {num(batch,3)} 小时</Type></span>
      <strong><Type>{status} {num(total,3)} / {num(hours,3)} 小时</Type></strong>
    </button>
    <div className="machine-scale" style={{gridTemplateColumns:'repeat('+n+',minmax(0,1fr))'}} role="group" aria-label={'每格一批 · 可排 '+count+' 批'}>
      {Array.from({length:n},(_,i)=>{
        const grouped=i===7&&target>8
        const buyer=b.orgs.find(x=>x.id===participants[i])
        const identity=buyer&&!grouped?buyer.id:undefined
        const name=buyer?.name
        const open=i>=plan
        const style=grouped?'folded':open?'spare':i>=count?'over':!buyer?'unknown':'occupied'
        const selected=!pilot&&!!identity&&identity===(link.hover||link.selected)
        const caption=grouped?'其余 '+(target-i)+' 批':open?'空余机时':!buyer?'第 '+(i+1)+' 批待补':pilot?'查看'+name+'所在的试单':'查看'+name+'的'+a.s.process+'反馈'
        return <button key={i} className={'machine-window '+style+(selected?' active':'')} style={{animationDelay:(.16+.052*i)+'s'}}
          onClick={()=>pick(identity)} aria-label={caption} title={caption} aria-pressed={identity?selected:undefined}
          onPointerEnter={e=>{if(!pilot&&e.pointerType==='mouse')link.peek(identity)}} onPointerLeave={()=>link.peek()}
          onFocus={()=>{if(!pilot)link.peek(identity)}} onBlur={()=>link.peek()}>
          {grouped?<b>+{target-i}</b>:open?<i/>:buyer?<ProductMark sector={a.s} index={Math.max(0,a.local.findIndex(o=>o.id===identity))} size={29}/>:<span>待补</span>}
        </button>
      })}
    </div>
  </div>
}

function SupplyCheck({a}:{a:Assessment}){
  const {show}=useDesk()
  const r=a.blocked[0]
  if(!r||r.rest==null||r.available.n==null||r.need==null)return null
  const power=r.m==='power',u=power?' kVA':' ㎡'
  const have=r.available.n,need=r.need
  const title=(power?'电力':'厂房')+'缺口'
  const roll='缺 '+num(-r.rest,3)+u
  const proof=()=>show({type:'calculation',proof:{
    title,value:roll,expression:'首期需要 '+num(need,3)+' − 可用 '+num(have,3)+' = '+num(-r.rest!,3)+u,
    note:power?'按园区可交付的剩余配电容量计算。核对增容批复与接入日期前，仍按当前台账判断。':'只比较同一时点能交付的面积。层高、荷载和能否连片还要现场确认。',refs:r.refs}})
  return <button className="supply-check" onClick={proof} aria-label={'查看'+title+'依据'}>
    {power?<Dial supply={have} draw={need} max={Math.max(need,have)}/>:<ParkModel power={a.resources[0]?.rest??undefined} space={r.rest}/>}
    <div className="supply-reading"><small><Type>{a.park?.name||'园区'} · {title}</Type></small>
      <strong><Type>{num(-r.rest,3)}{u}</Type></strong>
      <span><Type>可用 {num(have,3)}　需要 {num(need,3)}</Type></span>
    </div>
  </button>
}
function OrderShelf({a}:{a:Assessment}){
  const id='shelf'+useId().replace(/\W/g,'')
  const {show}=useDesk()
  if(a.cap==null||a.load==null||!a.rate)return null
  const shape=stockShape(a.s)
  const clip=id+'range'
  const proof=()=>show({type:'calculation',proof:{
    title:'约谈的订单依据',value:pct(a.load,a.rate),
    expression:num(a.volume,3)+' ÷ '+num(a.cap,3)+' × 100%　·　项目门槛 '+pct(a.rate),
    note:'按已有记录，'+a.rows.filter(x=>x.amount>0).map(x=>x.org.name+' '+num(x.amount,3)+' '+a.s.unit).join('、')+'。'+(a.pending.length?'含待核数量，先问清可转订单。':'共性服务需求和可转订单分别调查。'),refs:unique([...a.rows.flatMap(x=>x.refs),...a.capacity.refs,...a.gate.refs])}})
  const pos=4+4.4*a.rate
  return <button className="brief-shelf" onClick={proof} aria-label="查看约谈的订单依据">
    <div className="brief-shelf-head"><span><Type>{a.pending.length?'暂估覆盖':'订单覆盖'} {pct(a.load,a.rate)}</Type></span><b><Type>约谈线 {pct(a.rate)}</Type></b></div>
    <svg viewBox="0 0 448 113" fill="none" aria-hidden="true">
      <Cast id={id} shape={shape} sector={a.s}/>
      <clipPath id={clip}><rect x="4" y="1" width={440*limit(a.load/100)} height="110"/></clipPath>
      <path d="M4 90H444L448 100H0Z" fill="#71ad99"/>
      <rect x="1" y="100.4" width="446" height="6" rx="1.7" fill={'url(#'+id+'ledge)'}/>
      {Array.from({length:10},(_,i)=><use href={'#'+id+'empty'} x={26+i*44} y="19" opacity=".63" key={i}/>)}
      <g clipPath={'url(#'+clip+')'}>{Array.from({length:10},(_,i)=><use className="shelf-sample" href={'#'+id+(shape==='metal'?'slate':shape==='film'?'jade':'frost')} x={26+i*44} y="19" style={{animationDelay:(i*.055)+'s'}} key={i}/>)}</g>
      <path d={`M${pos} 2V109`} stroke="#774627" strokeWidth="5" opacity=".7"/>
      <path d={`M${pos} 4V111`} stroke="#f5c57b" strokeWidth="2.6" strokeDasharray="5 2"/>
      <circle cx={pos} cy="4" r="4" fill="#ffe6ad"/>
    </svg>
    <span><Type>{num(a.volume,3)} {a.s.unit} / 年产 {num(a.cap,3)} {a.s.unit}</Type></span>
  </button>
}

export function FocusMeasure({a,link}:{a:Assessment,link:Pick}){
  const plan=initiative(a)
  if(a.pilot||plan.candidate||a.bottleneck&&a.capacityShortfall)return <WorkWindows a={a} link={link}/>
  if(a.blocked.length)return <SupplyCheck a={a}/>
  if(a.lead&&a.cap&&a.rate!=null&&a.rows.length&&a.verdict!=='check')return <OrderShelf a={a}/>
  return null
}
