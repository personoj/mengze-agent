import { ArrowDown,ArrowRight,ArrowUpRight,Calculator,Check,ChevronRight,FileText,Info,Link2 } from 'lucide-react'
import {num,pct,label,displayValue,unit,unique,mmdd} from '../../shared/format.ts'
import {explainAmount} from '../../shared/lookback.ts'
import { isScenario,scenarioWords } from '../../shared/agent.ts'
import type {Fact,Plan,Turn,Id} from '../../shared/types.ts'
import type {Assessment} from '../../shared/analysis.ts'
import {useDesk} from '../store.tsx'
import {FactRow,Sheet,Button,Badge} from '../ui.tsx'
import {Tokens} from '../strategy/Tokens.tsx'
import type {Reading} from '../../shared/signals.ts'
import {Type,Prose} from '../Type.tsx'
import './claims.css'
export type Citation={title:string,value:string,expression:string,note:string,refs:Id[],assumed?:string,reading?:Reading}

const digits=/(\d{1,3}(?:[,，]\d{3})+|\d+)(?:\.\d+)?\s*(?:万?千伏安|万?kVA|万?平方米|万?平米|万?㎡|万?m²|%|％|万?吨|万?台|万?卷|万?件|万?套|万?个|万元|天|批|小时)/ig
const near=(v:number|undefined|null,n:number,d=0)=>v!=null&&Math.abs(v-n)<=.5001*10**(-d)
export function traceNumber(a:Assessment,p:Plan,t:Turn,match:string,sentence=t.answer):Citation|undefined{
  const raw=match.replace(/[,，\s]/g,'')
  const shown=raw.replace(/^[\d.]+/,'')
  const scaled=shown.startsWith('万')&&shown!=='万元'&&shown!==a.s.unit
  const n=scaled?+(parseFloat(raw)*10000).toFixed(5):parseFloat(raw),d=raw.match(/\.(\d+)/)?.[1]?.length??0
  const u=scaled?shown.slice(1):shown
  const measure=u==='千伏安'||u.toLowerCase()==='kva'?'power':/㎡|平方米|平米|m²/.test(u)?'space':undefined
  const unitName=measure==='power'?'kVA':measure?'㎡':u==='％'?'%':u
  const marks=p.compare?.length?[]:a.facts.filter(f=>t.refs.includes(f.id)&&typeof f.value==='number'&&f.value===n&&unit(f.metric,a.s)===unitName&&a.usable.includes(f))
  const explain=(title:string,value:string,expression:string,note:string,refs:Id[],assume=false)=>{
    const list=unique(refs)
    if(!list.length&&!assume)return
    return {title,value,expression,note,refs:list,assumed:assume&&isScenario(p)?scenarioWords(p,a):undefined}
  }
  const back=t.tools.find(r=>r.pair)?.pair?.baseline
  const cited=(unitName==='%'&&near(back?.load,n,d)&&!near(a.load,n,d)&&!near(a.rate,n,d))||(u===a.s.unit&&back?.volume===n&&n!==a.volume)
  if(back&&cited){
    const matches=back.refs.filter(id=>a.facts.some(f=>f.id===id&&['open','bound','gross','capacity'].includes(f.metric)))
    return explain('当时的订单覆盖率',pct(back.load,back.gate),explainAmount(back,a.s),mmdd(back.at)+' 当时的判断为“'+back.title+'”。'+back.line,matches.length?matches:back.refs)
  }
  const order=a.purchase?.orders
  const receipt=a.purchase?.invoice
  if(order&&receipt&&!p.compare?.length&&!order.stale&&/采购|订单|签收|复购|下单|大货|约定|收货/.test(sentence)&&t.refs.some(k=>order.refs.includes(k)||k===receipt.id)){
    if(u===a.s.unit&&order.count>1&&near(order.sum,n,d)){
      const amounts=[order.start,...order.positive.map(r=>r.order.quantity)].filter(q=>q>0)
      return explain('累计本地采购',match,amounts.map(q=>num(q,3)).join(' + ')+' = '+num(order.sum,3)+' '+u,'按不同凭证逐笔合计。只比较后续各笔的约定与签收用时，年度可转意向不随采购单累加。',[receipt.id,...order.positive.map(r=>r.f)])
    }
    const signed=order.positive.filter(i=>t.refs.includes(i.f)&&(u===a.s.unit&&i.order.quantity===n||u==='天'&&(i.order.agreed===n||i.order.received===n)))
    if(signed.length&&!(u===a.s.unit&&near(order.start,n,d)&&/首单|首次/.test(sentence))){
      const r=signed.at(-1)!.order
      return explain(u==='天'?'大货合同与签收':'采购与签收凭证',match,'本笔 '+num(r.quantity,3)+' '+a.s.unit+' · 约定 '+num(r.agreed)+' 天，实际 '+num(r.received)+' 天',r.source+'。只核对本笔交货期限，不使用打样周期。',signed.map(i=>i.f))
    }
    if(u===a.s.unit&&order.start===n&&n>0)return explain('首笔本地采购',match,receipt.source,'这是第一次核实的下单量，签收情况要单独检查。',[receipt.id])
  }
  if(measure){
    const row=a.resources.find(r=>r.m===measure)!
    const ad=row.available.n,need=row.need,rest=row.rest
    const guessed=measure==='power'?(p.plusPower??p.supplyPower)!=null:(p.supplySpace??p.plusSpace)!=null
    const requires=(measure==='power'?p.needPower:p.needSpace)!=null
    if(rest!=null&&Math.abs(rest)===n&&ad!=null&&need!=null&&/(?:缺|余|短|减|增|差|剩|超)/.test(t.answer)){
      const title=(measure==='power'?'电力':'厂房')+(rest<0?'缺口':rest>0?'余量':'恰好满足')
      const note=rest<0?'项目需求超过可交付余量。先核对可兑现的增量与到位时间。':'当前可用量能覆盖这一项需求。投产前还需复核实际可交付时间。'
      return explain(title,num(n,3)+' '+unitName,rest<0?`项目需 ${num(need)} − 园区可用 ${num(ad)} = ${num(-rest)} ${unitName}`:`园区可用 ${num(ad)} − 项目需 ${num(need)} = ${num(rest)} ${unitName}`,note,row.refs,requires||guessed)
    }
    if(near(need,n,d)&&requires){
      return explain('本轮假设 · 项目需求',match,'项目原报 '+num(row.required.n)+' '+unitName+' → 本轮 '+num(need)+' '+unitName,'本轮采用提问中的条件。实际记录以项目方的凭证为准。',row.required.refs,true)
    }
    if(near(ad,n,d)&&guessed){
      const prior=typeof row.available.fact?.value==='number'?row.available.fact.value:null
      const gap=measure==='power'?p.gapPower:p.gapSpace
      if(gap!=null&&need!=null)return explain('按缺口反推园区可用量',match,'项目需 '+num(need,3)+' − 假设缺口 '+num(gap,3)+' = '+num(ad,3)+' '+unitName,'园区原档案为 '+num(prior,3)+' '+unitName+'。核对可交付数量和时间后再调整。',row.refs,true)
      return explain('本轮假设 · 园区可用量',match,'园区原值 '+num(prior)+' '+unitName+' → 本轮 '+num(ad)+' '+unitName,'请园区核实可调配的增量与时间表。',row.available.refs,true)
    }
  }
  const terms=!!(p.open!=null||p.capacity!=null||p.transfers||a.supplement)
  const rowRefs=a.rows.flatMap(r=>r.refs)
  if(unitName==='%'&&near(a.load,n,d)&&a.cap){
    return explain('订单覆盖率',pct(a.load,a.rate),num(a.volume,3)+' ÷ '+num(a.cap)+' × 100% = '+pct(a.load,a.rate),
      '按同一年度口径，统计本地可转订单占拟建年产能的比例。'+(a.pending.length?'含待确认的外协上限。':'')+'该比例不能代替开工率或盈利测算。',[...rowRefs,...a.capacity.refs],terms)
  }
  if(unitName==='%'&&near(a.rate,n,d)){
    return explain('项目方约谈门槛',pct(a.rate),num(a.cap)+' '+a.s.unit+' × '+pct(a.rate)+' = '+num(a.threshold)+' '+a.s.unit,'这是本项目提出的筛选条件，调整门槛会改变约谈所需订单量。',[...a.capacity.refs,...a.gate.refs],p.gate!=null||p.capacity!=null)
  }
  if(u===a.s.unit){
    if(a.supplement&&n===a.supplement&&(!marks.length||/新增|另有|新买家|额外|新客户/.test(sentence)))return explain('新买家 · 可转意向',match,num(a.baseVolume,3)+' + '+num(a.supplement,3)+' = '+num(a.volume,3)+' '+u,'新意向来自提问，没有入库。核对买家、年度、锁定量及重复订单后再决定是否调整。',rowRefs,true)
    if(a.supplement&&n===a.baseVolume)return explain('现有买家计入量',match,a.rows.map(r=>num(r.amount,3)).join(' + ')+' = '+num(n,3)+' '+u,'未计入新增意向。'+a.rows.map(r=>r.org.name+' '+num(r.amount,3)+' '+u).join('，')+'。',rowRefs,terms)
    if(a.deficit!=null&&a.deficit>0&&n===a.deficit&&!marks.length){
      return explain('距约谈线还差',match,num(a.threshold)+' − '+num(a.volume,3)+' = '+num(a.deficit,3)+' '+u,'门槛量减去当前可计订单。'+a.releaseTerms,a.relevant,terms||p.gate!=null)
    }
    if(n===a.volume&&(a.rows.length>1||a.supplement)){
      const extra=a.supplement?' + '+num(a.supplement,3):''
      const note=a.supplement?'另有 '+num(a.supplement,3)+' '+u+' 来自提问中的新买家，待核实。':''
      return explain(a.supplement?'计入新意向后':'可计入的本地订单量',match,a.rows.map(r=>num(r.amount,3)).join(' + ')+extra+' = '+num(n,3)+' '+u,a.rows.map(r=>r.org.name+' '+num(r.amount,3)+' '+u+'（'+r.basis+'）').join('，')+'。'+note,rowRefs,terms)
    }
    const simulated=a.rows.find(r=>r.amount===n&&r.hypothetical)
    if(simulated)return explain(simulated.org.name+' · 可转量假设',match,'按用户给定条件重算',simulated.basis+'。档案原值未变。',simulated.refs,true)
    if(a.cap===n&&p.capacity!=null)return explain('假设年产能',match,'实际记录 '+num(a.capacity.n)+' '+u,'测算值来自本轮给定条件。',a.capacity.refs,true)
  }
  if(u==='天'&&!p.compare){
    const stages=[['trialDays','试单准备期','从启动到具备试单条件。采购方的交样目标另计。',/试单准备|准备期|可启动|可以启动/],
      ['retrofitDays','改造调试周期','从实施改造到调试。停机成本和交付改善仍需验证。',/改造调试|设备改造|技改周期/],
      ['newDays','新建试产周期','从选址确定到试产。审批、订单与场地条件另查。',/建成试产|新厂试产|新建周期/]] as const
    for(const [metric,title,note,matchStage] of stages){
      const org=metric==='newDays'?a.lead:a.provider
      const period=a.get(org,metric)
      if(near(period.n,n,d)&&matchStage.test(sentence)&&period.refs.some(id=>t.refs.includes(id))){
        return explain(title,match,(org?.name??a.s.name)+' · '+(period.fact?.scope??title),note,period.refs)
      }
    }
  }
  if(u==='天'&&a.waitAvg===n&&a.slow.length>1){
    return explain(a.s.process+'平均用时',match,'（'+a.slow.map(w=>num(w.current)).join(' + ')+'）÷ '+a.slow.length+' = '+num(n)+' 天','分母是报告交期超过期望值的企业数。',a.slow.map(w=>a.get(w.org,'lead').fact!.id))
  }
  if(marks.length&&new Set(marks.map(f=>f.metric)).size===1){
    const first=marks[0]
    return explain(label(first.metric,a.s),match,marks.length===1?(a.orgs.find(o=>o.id===first.org)?.name??'')+' · '+first.scope:marks.length+' 份同指标记录',marks.length===1?first.quote:'按各企业记录的适用范围分别核对。',marks.map(f=>f.id))
  }
  return undefined
}

export function Claims({a,p,t}:{a:Assessment,p:Plan,t:Turn}){
  const {show}=useDesk()
  const seen=new Set<string>()
  const rendered=t.answer.split(/\n+/).filter(Boolean).map((x,i)=>{
    let tail=0
    const line:React.ReactNode[]=[]
    for(const m of x.matchAll(digits)){
      const s=m[0],k=m.index!
      if(k>tail)line.push(x.slice(tail,k))
      const proof=traceNumber(a,p,t,s,(x.slice(0,k).split(/[。！？]/).at(-1)??'')+x.slice(k).split(/[。！？]/)[0])
      const caption=s.replace(/([0-9])\s*(?=[a-zA-Z千平㎡吨件套台卷个天批小万])/g,'$1\u00a0')
      const key=proof?.title+caption
      if(proof&&!seen.has(key)&&seen.size<(a.purchase?.orders?.latest?14:8)){
        seen.add(key)
        line.push(<button className="cited-number" key={k} title={'查看依据 · '+proof.title} onClick={()=>show({type:'calculation',proof})}>{caption}</button>)
      }else line.push(<span className="figure-unit" key={k}>{caption}</span>)
      tail=k+s.length
    }
    if(tail<x.length)line.push(x.slice(tail))
    return <p key={i}><Prose>{line}</Prose></p>
  })
  return <div className="turn-text">{rendered}</div>
}
export function Calculation({proof}:{proof:Citation}){
  const {b,back}=useDesk()
  const r=proof.reading
  const facts=proof.refs.map(k=>b.facts.find(x=>x.id===k)).filter(f=>!!f)
  return <Sheet title={proof.title} sub={b.area+'　·　'+(proof.assumed?'情景测算':'依据回查')} width="side" className="claim-check">
    <div className="claim-calc">
      <div className="proof-values">
        <div><strong><Type>{proof.value}</Type></strong>
          <h3><Type>{proof.expression}</Type></h3></div>
        {r&&<Tokens now={r.now} then={r.then} rule={r.rule} alert={r.alert}/>}
      </div>
      <p><Type>{proof.note}</Type></p>
    </div>
    {proof.assumed&&<div className="claim-assumed"><Badge tone="blue">本轮假设</Badge>{proof.assumed}</div>}
    {facts.length>0&&<div className="claim-basis">
      <h3>档案原值 <small>{facts.length} 条</small></h3>
      {facts.map(f=><FactRow key={f.id} f={f} showOrg/>)}
    </div>}
  </Sheet>
}
