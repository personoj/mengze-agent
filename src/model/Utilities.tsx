import { useState } from 'react'
import { ChevronDown, CircleHelp, RotateCcw, SlidersHorizontal, Warehouse, Zap } from 'lucide-react'
import type { Assessment } from '../../shared/analysis.ts'
import type { Inquiry,Plan } from '../../shared/types.ts'
import { num,pct,validNumber } from '../../shared/format.ts'
import { isScenario } from '../../shared/agent.ts'
import { useDesk } from '../store.tsx'
import { Badge, Button } from '../ui.tsx'
import { materialSound } from '../sounds.tsx'
import { Dial } from './Dial.tsx'
import { Type } from '../Type.tsx'
import './utilities.css'

function reading(n?:number|null){
 return n==null?'待核实':n<0?'缺 '+num(-n):n>0?'余 '+num(n):'恰好够用'
}
export function Utilities({a,q,p}:{a:Assessment,q:Inquiry,p:Plan}){
  const {b,show}=useDesk()
  const [power,space]=a.resources
  const [adjust,play]=useState<'power'|'space'|''>('')
  const [variable,set]=useState<'need'|'provide'>('need')
  const [input,edit]=useState('')
  const chosen=adjust==='space'?space:power
  const req=chosen.need??0,avail=chosen.available.n??0
  const assumed=!!adjust&&input!==''&&validNumber(chosen.m,Number(input))
  const localNeed=assumed&&variable==='need'?+input:req
  const localAvail=assumed&&variable==='provide'?+input:avail
  const rest=localAvail-localNeed
  const primary=adjust==='power'?rest:power.rest
  const size=adjust==='space'?rest:space.rest
  const enough=primary!=null&&primary>=0&&size!=null&&size>=0
  const toggle=(key:typeof adjust,x:typeof variable='need')=>{
    const supplied=key==='space'?space:power
    play(key)
    set(x);edit(String((x==='need'?supplied.need:supplied.available.n)??''))
  }
  const unit=adjust==='space'?'㎡':'kVA'
  const threshold=variable==='need'?avail:req
  const limit=Math.max(req,avail,1)*1.45
  const source=(org?:string,key?:string)=>{
    if(key)return show({type:'evidence',id:key})
    if(org)show({type:'write',org})
  }
  const caption=assumed?'临时试算':isScenario(p)?'本次假设':'档案条件'
  function ask(){
    if(!assumed)return
    const key=adjust==='space'?'厂房':'用电'
    const provide=adjust==='space'?'可用厂房':'可用电力'
    const text=variable==='need'?`如果${a.lead?.name??'项目'}首期${key}需要 ${num(localNeed,3)} ${unit}，还缺哪些条件？`:`如果园区${provide}达到 ${num(localAvail,3)} ${unit}，${a.lead?.name??'项目'}还需核实什么？`
    show({type:'ask',initial:text,auto:true,inquiry:q.id})
  }
  const rows=([power,space] as const).map(r=>{
    const selecting=adjust===r.m
    const rest=selecting?localAvail-localNeed:r.rest
    const need=selecting?localNeed:r.need,supply=selecting?localAvail:r.available.n
    const name=r.m==='power'?'电力':'厂房',suffix=r.m==='power'?'kVA':'㎡'
    const gap=r.m==='power'?p.gapPower:p.gapSpace
    const derivation=gap!=null&&!selecting&&need!=null&&supply!=null?()=>{
      const original=typeof r.available.fact?.value==='number'?num(r.available.fact.value,3)+' '+suffix:'待核'
      show({type:'calculation',proof:{
        title:name+' · 按缺口反推可用量',value:num(supply,3)+' '+suffix,
        expression:'项目需 '+num(need,3)+' − 假设缺口 '+num(gap,3)+' = '+num(supply,3)+' '+suffix,
        note:'园区台账的可用量为 '+original+'。要按试算条件推进，先请园区核对能交付的数量和时间。',refs:r.refs,assumed:'缺口按 '+num(gap,3)+' '+suffix+' 计算'
      }})
    }:undefined
    const appliedNeed=r.m==='power'?p.needPower!=null:p.needSpace!=null
    const appliedPark=r.m==='power'?p.supplyPower!=null||p.plusPower!=null:p.supplySpace!=null||p.plusSpace!=null
    return <div key={r.key} className={'utility-pair '+(rest==null?'unclear':rest<0?'short':'ok')+(selecting?' active':'')}>
      <button disabled={r.rest==null} onClick={()=>toggle(selecting?'':r.m)}>{r.m==='power'?<Zap size={15}/>:<Warehouse size={15}/>}{name}</button>
      <div className="utility-items">
        <button onClick={derivation??(()=>source(a.park?.id,r.available.fact?.id))} title={derivation?'查看反推依据':'查园区可用量原始记录'}>
          <span>{derivation?'反推可用':appliedPark||selecting&&variable==='provide'?'假设可用':'可用'}</span> {num(supply)}
        </button>
        <button onClick={()=>source(a.lead?.id,r.required.fact?.id)} title="查项目实际需求">
          <span>{appliedNeed||selecting&&variable==='need'?'假设需':'需'}</span> {num(need)}
        </button>
      </div>
      <button disabled={r.rest==null} onClick={()=>toggle(selecting?'':r.m)} aria-expanded={selecting} title={'调整'+name+'条件'}><b>{reading(rest)}{rest!=null&&rest!==0?' '+suffix:''}</b><ChevronDown size={14}/></button>
    </div>
  })
  return <div className={'utilities-card '+(enough?'served':'')+(adjust?' adjust':'')}>
    <div className="utilities-bar">
      <div className="utilities-art">{power.need!=null&&power.available.n!=null?<Dial max={Math.max(power.available.fact?.value as number??0,power.required.fact?.value as number??0,power.need,power.available.n)*1.28} draw={adjust==='power'?localNeed:power.need} supply={adjust==='power'?localAvail:power.available.n}/>:<CircleHelp size={37}/>}</div>
      <div className="utilities-logic">
        <div className="utility-head"><div><b>{a.park?.name||'园区承接'}</b><span>{caption}</span></div>
          <button disabled={power.rest==null&&space.rest==null} onClick={()=>toggle(adjust?'':power.rest!=null?'power':'space')} aria-expanded={!!adjust}><SlidersHorizontal size={14}/>{adjust?'收起试算':'调整条件'}</button>
        </div>
        {rows}
      </div>
    </div>
    {adjust&&<div className="utility-tune">
      <div className="utility-var">
        <div className="utility-which"><button className={variable==='need'?'chosen':''} onClick={()=>toggle(adjust,'need')}>项目首期需求</button><button className={variable==='provide'?'chosen':''} onClick={()=>toggle(adjust,'provide')}>园区可用量</button></div>
        <label className="row"><input aria-label="试算数值" type="number" min="0" step="any" value={input} onChange={e=>edit(e.target.value)}/>{unit}</label>
      </div>
      <div className="utility-track"><i style={{left:100*threshold/limit+'%'}}/>
        <input type="range" min={0} step={unit==='kVA'?10:50} max={limit} value={assumed?+input:0} onChange={e=>{
          const v=+e.target.value
          if((v>=threshold)!==(+input>=threshold))materialSound.cue('latch')
          edit(String(v))
        }} aria-label="拖动试算"/>
      </div>
      <div className="utility-limit"><button onClick={()=>edit(String(threshold))}>试试临界值 {num(threshold)} {unit}</button>
        <button onClick={()=>toggle(adjust,variable)}><RotateCcw size={13}/>复位</button>
      </div>
      <div className="respond-action">
        <p>{!assumed?'填一个非负数试算。':enough?'厂房与电力都能满足。还需核实兑现时间。':'本次仍有缺口，原档案和安排不变。'}</p>
        <Button size="sm" disabled={!assumed} onClick={ask}>按此条件追问</Button>
      </div>
    </div>}
  </div>
}
