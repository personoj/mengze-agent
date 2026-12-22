import { useState } from 'react'
import { ArrowRight, CalendarCheck2, Check, FileCheck2, FileSearch2, ReceiptText } from 'lucide-react'
import type { Action } from '../../shared/types.ts'
import { num, today, validNumber } from '../../shared/format.ts'
import { useDesk } from '../store.tsx'
import { Badge, Button, Field, Sheet } from '../ui.tsx'
import { materialSound } from '../sounds.tsx'
import { Type } from '../Type.tsx'
import { Pouch } from '../press/pouch.tsx'
import { sampleRecords } from '../press/Receipt.tsx'
import './order.css'

export function FirstOrder({task,cancel}:{task:Action,cancel:()=>void}){
  const {b,save,busy,go,toast}=useDesk()
  const pilot=b.actions.find(t=>t.id===task.followTrial)!
  const [qty,inputAmount]=useState('')
  const [date,setDate]=useState(today())
  const [source,cite]=useState('')
  const [note,explain]=useState('')
  const row=sampleRecords(b,pilot,true).find(r=>r.org===task.org)!
  const quote=b.facts.find(f=>task.refs.includes(f.id)&&f.metric==='open'&&f.org===row.org)
  const provider=b.orgs.find(o=>o.id===pilot.org)!
  const sector=b.sectors.find(s=>s.id===task.sid)!
  const unit=sector.unit
  const offered=typeof quote?.value==='number'?quote.value:undefined
  const has=qty!==''&&validNumber('landed',+qty)
  const ok=has&&!!date&&date<=today()&&!!source.trim()&&!!note.trim()&&!busy
  const product=sector.name==='食品包装'
  const job={id:row.org,name:row.name,title:row.title,style:row.style,active:true}
  const option=Math.max(.01,Math.round((offered??10)*10)/100)
  function prefill(paid:boolean){
    inputAmount(paid?String(option):'0')
    const supplier=provider?.name??'本地服务方'
    cite(row.name+' · '+(paid?'脱敏采购单 MZ-061':'采购台账与比价单')+'（演练）')
    explain(paid?'已向'+supplier+'下首单。'+(product?row.title+'包装，':'')+'本地采购 '+num(option,3)+' '+unit+'，交付和复购待查。':'截至核对日，试样已通过。因批量报价仍高于原供应商，尚未在本地下单。')
  }
  async function confirm(){
    if(!ok)return
    const res=await save({type:'record',task:task.id,reason:row.name+(+qty>0?'首笔本地采购 '+num(+qty,3)+' '+unit:'尚未转为本地订单'),items:[{
      metric:'landed',org:row.org,date,value:+qty,days:0,trust:'verified',origin:'项目记录',source,quote:note,
      scope:('本轮'+pilot.title+'之后的首笔本地订单，不计入年意向量').slice(0,180),resolution:'replace',
    }]})
    if(!res)return
    materialSound.cue(+qty>0?'resolve':'hold')
    go('insight',task.sid,task.inquiry);toast('已核对首笔采购，保留原年度口径')
  }
  return <Sheet title="核对首笔本地采购" width="side" sub={row.name+'　 / 　'+pilot.title}
    footer={<><Button kind="quiet" onClick={cancel}>返回</Button><Button disabled={!ok} loading={busy} onClick={confirm}><Check size={16}/>确认凭证并复盘</Button></>}>
    <div className="po-form">
      {b.demo&&<div className="po-presets row wrapline"><Badge tone="gold">虚拟凭证</Badge><button onClick={()=>prefill(true)}><ReceiptText size={14}/>调入演练采购单</button><button onClick={()=>prefill(false)}>仍未下单</button></div>}
      <section className="po-paper">
        <div className="po-source">
          {product?<Pouch job={job}/>:<FileSearch2 size={32}/>}
          <div><span>{row.passed?'已通过验收':'未通过验收'}　·　{num(row.days)} 天交样</span><h3><Type>{row.name}</Type></h3>
          {offered!=null&&<small>此前提到年可转 {num(offered)} {unit}</small>}</div>
          <div className="po-value"><label htmlFor="po-qty">首笔本地采购量</label>
            <div className="row smallgap"><input id="po-qty" type="number" min={0} step="any" placeholder="待核" value={qty} onChange={e=>inputAmount(e.target.value)}/><b>{unit}</b></div>
          </div>
        </div>
        <Field name="凭证出处"><input placeholder="脱敏单据编号或采购台账" maxLength={200} value={source} onChange={e=>cite(e.target.value)}/></Field>
        <Field name="核对日期"><input type="date" max={today()} value={date} onChange={e=>setDate(e.target.value)}/></Field>
        <Field name={has&&+qty===0?'未下单原因':'供货方与单据摘录'} wide><textarea placeholder="记录凭证中的本地供货方、数量或暂未下单的原因" value={note} rows={3} maxLength={1600} onChange={e=>explain(e.target.value)}/></Field>
      </section>
      <div className="po-note"><FileCheck2 size={18}/><p>{has?+qty===0?'未转单，下一步核查价格、账期与准入条件。':'这笔订单单独跟踪。年可转量和招商测算不重复加算。':'仅记录试单后的首笔本地订单。核实尚未下单时填 0。'}</p></div>
    </div>
  </Sheet>
}
