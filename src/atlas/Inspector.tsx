import { ChevronLeft, ChevronRight, Quote } from 'lucide-react'
import { useDesk } from '../store.tsx'
import type { Assessment } from '../../shared/analysis.ts'
import type { Fact, Metric, Organization } from '../../shared/types.ts'
import { displayValue,label,mmdd,num,pct,trustWords } from '../../shared/format.ts'
import { FactReplay } from '../Replay.tsx'
import { Type } from '../Type.tsx'
import { Badge,Button,CallButton,IconButton } from '../ui.tsx'
import { taskDraft } from '../plans.ts'
import type { Lens,Channel } from './Channels.tsx'

export function labelOf(a:Assessment,id:string,lens:Lens){
  const m=a.s.unit
  if(id===a.provider?.id)return a.slots.n==null?'机时待核':num(a.slots.n)+' 小时'
  if(id===a.park?.id)return a.blocked.length?'有缺口':'园区'
  if(id===a.lead?.id)return lens==='orders'&&a.load!=null?pct(a.load):'拟招'
  const r=a.rows.find(r=>r.org.id===id)
  if(lens==='orders')return !r||r.missing?'待核':(r.estimated?'≤ ':'')+num(r.amount)+' '+m
  const w=a.waits.find(w=>w.org.id===id)
  if(a.purchase?.org.id===id&&a.purchase.n!=null)return a.purchase.orders?.latest?'累计 '+a.purchase.orders.amount:a.purchase.n===0?'未下单':'首单 '+num(a.purchase.n)+' '+m
  const receipt=a.result?.outcome?.deliveries?.find(t=>t.org===id)
  if(receipt)return receipt.passed?num(receipt.days)+' 天':'返工'
  return w?num(w.current)+' 天':a.get(r?.org,'lead').n==null?'待问':'待核'
}

export function Inspector({a,o,lens,previous,next,routes}:{a:Assessment,o:Organization,lens:Lens,previous:()=>void,next:()=>void,routes:Channel[]}){
  const {b,go,show}=useDesk()
  const q=b.inquiries.find(q=>q.sid===a.s.id&&q.plan.intent!=='study')
  const org=o.id
  const row=a.rows.find(r=>r.org.id===org)
  const issue=a.gaps.find(g=>g.org.id===org)
  const wait=a.waits.find(r=>r.org.id===org)
  const receipt=a.result?.outcome?.deliveries?.find(t=>t.org===org)
  const eligible=a.result??a.pilot
  const unit=a.s.unit
  const compound=org===a.provider?.id,park=o.kind==='园区',project=o.kind==='招商线索'
  const pending=row?.estimated||row?.missing
  const channel=routes.find(r=>r.id===org)
  const read=(m:Metric)=>a.get(o,m)
  const metrics:Metric[]=compound?['slots','batchHours']:park?['space','power']:project?['capacity','gate']:lens==='wait'&&wait?['lead','goal']:pending?['gross','open']:['open','bound']
  const first=metrics.map(m=>read(m).fact).find(Boolean)??a.usable.find(f=>f.org===org)
  const block=park?a.blocked[0]:undefined
  const proof=block?.available.fact??(lens==='wait'&&a.purchase?.org.id===org?(a.facts.find(f=>f.id===a.purchase?.orders?.last?.f)??a.purchase.invoice):undefined)??first
  const focus=compound?'本地服务方':park?'园区承接':project?'拟招项目':o.kind
  const title=compound?a.s.service:park?'园区资源':project?'新增产能':lens==='orders'?'转单意愿':a.s.process+'需求'
  const context=compound?a.readiness?'按现有机时，最多可排 '+a.maxBatches+' 批。':a.capacityShortfall?'现有机时不足以排入全部试单。':'先确认可调配的机时。':
    block?`${a.lead?.name??'项目方'}需要 ${num(block.need)} ${block.m==='power'?'kVA':'㎡'}。${a.support}。`:park?a.support+'。':project?a.title+'。':
    lens==='wait'&&receipt?'试单用时 '+num(receipt.days)+' 天，'+(!receipt.passed?'验收未通过。':receipt.days<=(eligible?.target??Infinity)?'按期通过。':'验收通过但超时。'):
    lens==='wait'&&wait?wait.delta>0?'比期望多等 '+num(wait.delta)+' 天。'+(routes.length>1?'另有 '+(routes.length-1)+' 家遇到相同问题。':''):'已达到企业期望。':
    pending?row?.missing?'现有记录不完整，暂不计入。':'还需区分客户指定与自主采购的订单。':
    row?(row.estimated?'面向项目暂估 ':'可转单量 ')+num(row.amount)+' '+unit+'，'+(row.isVerified?'已有核实记录。':'仍需订单凭证。'):o.about
  const link=()=>q?go('cases',q.id):show({type:'ask',sid:a.s.id})
  const verified=channel?.state==='purchase'
  const backToTrial=()=>go('insight',a.s.id,q?.id)
  const [m,n]=metrics
  return <section key={org+lens} className="atlas-report">
    <div className="row spread atlas-label"><span><Type>{focus}</Type></span>
      <div><IconButton label="上一家" onClick={previous}><ChevronLeft size={16}/></IconButton><IconButton label="下一家" onClick={next}><ChevronRight size={16}/></IconButton></div>
    </div>
    <button className="atlas-person" onClick={()=>go('files',org)}><h2><Type>{o.name}</Type></h2></button>
    <p className="atlas-contact"><Type>{o.person||o.place||a.s.name}</Type></p>
    <div className="atlas-datum">{metrics.map(key=>{
      const f=read(key).fact
      return <button key={key} disabled={!f} onClick={()=>f&&show({type:'evidence',id:f.id})}>
        <span><Type>{label(key,a.s)}</Type></span>
        <b className={f?'':'ask-next'}><Type>{f?displayValue(f,a.s):'待核'}</Type></b>
      </button>
    })}</div>
    <p className="atlas-context"><Type>{context}</Type></p>
    {proof?<div className="atlas-proof">
      <button onClick={()=>show({type:'evidence',id:proof.id})} className="atlas-quote"><Quote size={17}/><p><Type>{proof.quote}</Type></p></button>
      <div className="row wrapline"><button onClick={()=>show({type:'evidence',id:proof.id})}><Type>{mmdd(proof.date)} · {proof.interview?'模拟回访':proof.origin}</Type></button><FactReplay f={proof}/></div>
    </div>:<p className="atlas-context">{o.about}</p>}
    <div className="atlas-foot">
      {pending&&issue?<CallButton inquiry={q?.id} org={org} topic={issue.question}>回访{o.name}</CallButton>:
        lens==='orders'||project||park?<Button onClick={link}>看招商研判</Button>:
        (wait||compound)?<Button onClick={backToTrial}>{verified||a.impact?'看试单复盘':a.pilot?'跟进试单':a.bottleneck?'看共性问题':'看产业观察'}</Button>:
        <Button kind="border" onClick={()=>show({type:'write',org})}>补充记录</Button>}
      <button className="atlas-read" onClick={()=>go('files',org)}><Type>打开档案</Type></button>
    </div>
  </section>
}
