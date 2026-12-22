import {useState} from 'react'
import { FileCheck2, History, ReceiptText, RotateCcw } from 'lucide-react'
import {assess} from '../../shared/analysis.ts'
import type {Assessment} from '../../shared/analysis.ts'
import {mmdd,num,pct} from '../../shared/format.ts'
import {purchaseDraft} from '../plans.ts'
import {Type} from '../Type.tsx'
import {Badge,Button,Sheet} from '../ui.tsx'
import {useDesk} from '../store.tsx'
import {Bench} from './Bench.tsx'
import {Freight} from './Freight.tsx'
import './ledger.css'

export function Fulfilment({a,view}:{a:Assessment,view:()=>void}){
  const {b,show}=useDesk()
  const p=a.purchase!,orders=p.orders!
  const t=a.result!,unit=a.s.unit,x=orders.latest
  const seller=b.orgs.find(o=>o.id===t.org)?.name??'本地企业'
  const open=()=>show({type:'orders',sid:a.s.id,inquiry:t.inquiry})
  const has=orders.stage!=='empty'
  const [replay,run]=useState(0)
  const [focus,select]=useState<string>()
  if(orders.cross&&focus!==orders.cross.f.id)return <Bench a={a} back={()=>select(orders.cross!.f.id)}/>
  const title=orders.stale?'有一张后续凭证需要重核':x?x.quantity===0?p.org.name+'本次没有追加订单':
    (x.peak?'旺季':'常规期')+'大货，'+(orders.slow?'晚了 '+num(orders.gap)+' 天签收':orders.gap===0?'如期签收':'提前 '+num(-orders.gap!)+' 天签收'):
    p.n===0?'样品通过了，还没有下单':p.org.name+'在本地下了第一单'
  const note=orders.stale?orders.next:x?(x.quantity>0?'新一笔 '+num(x.quantity,3)+' '+unit+'。'+orders.punctual:x.note):p.n===0?p.invoice?.quote:
    (t.outcome?.pass??0)+' 批样品通过验收，首笔采购 '+num(p.n,3)+' '+unit+'。大货交期还需签收凭证。'
  return <>
    <div className="row spread result-eyebrow">
      <span className="kicker row"><i className="pulse"/>采购跟踪 · {p.org.name}</span>
      <div className="row">{orders.cross&&<button onClick={()=>select(undefined)}><Type>两家对照</Type></button>}<button onClick={view}><History size={14}/><Type>回看试单</Type></button></div>
    </div>
    <h2><Type>{title}</Type></h2>
    <p className="fulfil-conclusion"><Type>{note}</Type></p>
    <div className="order-animation">
      <Freight sector={a.s} buyer={p.org.name} seller={seller} region={b.area} unit={a.s.unit} quantity={x?.quantity??p.n!} agreed={x?.agreed} actual={x?.received} replay={replay} peak={x?.peak} compact/>
      {x&&x.quantity>0&&<button aria-label="重看交期" title="重看交期" onClick={()=>run(n=>n+1)}><RotateCcw size={15}/></button>}
    </div>
    <div className="shelf-ledger fulfil-values">
      <button onClick={()=>show({type:'evidence',id:p.expected.id})}><span><Type>年可转意向</Type></span><b><Type>{num(Number(p.expected.value),3)} {unit}</Type></b></button>
      <button onClick={()=>show({type:'evidence',id:p.invoice!.id})}><span><Type>首单核查</Type></span><b><Type>{p.n===0?'未下单':num(p.n,3)+' '+unit}</Type></b></button>
      <button onClick={open}><span><Type>{has?'累计采购':'后续采购'}</Type></span><b><Type>{has?orders.amount:'待核对'}</Type></b></button>
    </div>
    <div className="delivery-links">
      <button onClick={open}><ReceiptText size={15}/>{1+orders.checked.length} 份核查记录</button>
      <span>{has?'按单据逐笔累计':'首笔采购单独核算'}</span>
    </div>
  </>
}

export function Ledger({sid,inquiry}:{sid:string,inquiry?:string}){
  const {b,back,show}=useDesk()
  const a=assess(b,sid),q=b.inquiries.find(x=>x.id===inquiry)
  const p=a.purchase,orders=p?.orders,first=p?.invoice
  if(!p||!first||!orders)return <Sheet title="本地采购记录"><p>请先核实首单凭证。</p></Sheet>
  const start=()=>{
    if(orders.pending){show({type:'task',id:orders.pending.id,report:orders.pending.status==='open'});return}
    const fields=purchaseDraft(b,a,q,true)
    if(fields)show({type:'newTask',fields})
  }
  const caption=orders.pending?orders.pending.status==='paused'?'查看暂停原因':'继续核对本次采购':'再核一笔采购'
  const repeat=orders.checked.toReversed()
  return <Sheet width="large" title={p.org.name+' · 本地采购'} sub={b.area+' / '+a.s.name+(b.demo?'　·　演练凭证':'')}
    footer={<><Button kind="quiet" onClick={back}>返回</Button><Button onClick={start} icon={<FileCheck2 size={17}/>}>{caption}</Button></>}>
    <div className="order-books">
      <div className="ledger-total"><div><strong>{num(orders.sum,3)} {a.s.unit}</strong><span>核实 {orders.count} 笔本地采购</span></div>
        <p>{p.amount} 是年可转意向。<br/>单据独立累计{a.load==null?'。':'，年度覆盖率仍为 '+pct(a.load)+'。'}</p>
      </div>
      {repeat.map(({t,order:r,f,live},i)=>{
        const due=r.agreed!=null&&r.received!=null?r.received-r.agreed:0
        return <article key={t.id}>
          <div className="record-count"><span>{String(repeat.length+1-i).padStart(2,'0')}</span><small>{mmdd(r.day)}</small></div>
          <div>
            <div className="row wrapline"><h3>{r.quantity===0?'本次没有新增采购':'新一笔 '+num(r.quantity,3)+' '+a.s.unit}</h3>
              <Badge tone={!live?'red':r.quantity===0||due>0?'gold':''}>{!live?'已停用':r.quantity===0?'待查':due>0?'超期 '+num(due)+' 天':'按约签收'}</Badge>
            </div>
            {r.quantity>0&&<p>{r.peak?'旺季':'常规期'}大货 · 约定 {num(r.agreed)} 天，实际签收 {num(r.received)} 天。</p>}
            <p>{r.note}</p>
            <button onClick={()=>show({type:'evidence',id:f})}>{r.source}</button>
          </div>
        </article>
      })}
      <article>
        <div className="record-count"><span>01</span><small>{mmdd(first.date)}</small></div>
        <div><div className="row wrapline"><h3>{p.n===0?'首次核查未下单':'首笔本地采购 '+num(p.n,3)+' '+a.s.unit}</h3><Badge tone={p.n===0?'gold':''}>首单核查</Badge></div>
          <p>{first.quote}</p>
          <button onClick={()=>show({type:'evidence',id:first.id})}>{first.source}</button>
        </div>
      </article>
      <div className="row ledger-foot">
        <button onClick={()=>show({type:'evidence',id:p.expected.id})}>查看年可转意向的出处</button>
        <button onClick={()=>show({type:'task',id:a.result!.id})}>查看试单回单</button>
      </div>
    </div>
  </Sheet>
}
