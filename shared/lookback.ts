import type {Book,Industry,Inquiry,Plan,SourceTool,Version} from './types.ts'
import type {Assessment} from './analysis.ts'
import {num,pct,unique} from './format.ts'
import {asNumber} from './extract.ts'

/** Determine which quantities a question refers back to. These are retrieval
 * hints only. Quoting an old percentage does not create a new scenario. */
export function recalledRates(text:string){
  const q=text.normalize('NFKC').replace(/\s/g,'')
  const cn='零〇一二两三四五六七八九十百点'
  const rates=[...q.matchAll(/(\d+(?:\.\d+)?)%/g)].map(m=>Number(m[1]))
  for(const m of q.matchAll(new RegExp('百分之(['+cn+']+)','g')))rates.push(asNumber(m[1]))
  for(const m of q.matchAll(/([零一二两三四五六七八九十0-9])成([一二三四五六七八九1-9])?/g)){
    rates.push(asNumber(m[1])*10+(m[2]?asNumber(m[2]):0))
  }
  return rates.filter(n=>Number.isFinite(n)&&n>=0)
}
export const gateQuery=(q:string)=>/(约谈线|约谈条件|门槛|筛选条件|约谈标准|行业标准|招引标准)/.test(q)&&/(谁|从哪|哪来|哪里|哪份|出处|原话|怎么来|怎么定|依据|凭什么|标准|来源|论文|政策|规定|哪项|理论|报告|课题|研究|哪条)/.test(q)
export const historyQuery=(q:string)=>!gateQuery(q)&&(
 /改判|撤回|为什么.*暂缓|为什么.*不再|怎么.*不谈|原来.*成|不见.*了|改变.*建议|约谈.*取消|约谈.*变|哪句话|哪一?句.*改变|变了什么|凭什么.*(招|引|谈|见)|凭什么.*撤|历次研判|回访[前后]|上一版|哪.*保留|为什么.*覆盖率|什么时候.*改|改口|改了什么/.test(q)||
 (/(原(来|先)|当初|之前|当时|上次|先前|现在|怎么|为何|变到|变成|变为|降到|掉到|减少|前后|重算|改了|回查|从哪|依据|有没有变)/.test(q)&&(/覆盖|招商建议|约谈|暂缓|还招|推翻|判断|改过|招商结论/.test(q)||recalledRates(q).length>0)))
export const tradeQuery=(q:string)=>/复购|签收|首单|首笔|下单|实际采购|两笔采购|试单后|实际在本地|本地采购了|采购合计|下了两笔|已购|已经买|买了|采购的这|订了|(?:买|采购)[过了]?\s*[\d零一二两三四五六七八九十百千万]+(?:\.\d+)?\s*(?:吨|件|套|个)/.test(q)
export function projected(p:Partial<Plan>){
  return !!p.countyTrial||[p.needPower,p.needSpace,p.supplyPower,p.supplySpace,p.plusPower,p.plusSpace,p.gate,p.open,p.supplement,p.capacity,...Object.values(p.transfers??{})].some(x=>x!=null)
}
export const actualCase=(q:Inquiry)=>!projected(q.plan)&&!q.plan.compare&&q.plan.intent!=='study'
function quoteMatches(v:Version,rates:number[]){
  return v.load!=null&&rates.some(n=>Math.abs(n-v.load!)<.051)
}
export function referencesAnotherSubject(q:string){
  // "这个项目" can refer back to the only known change. An unfamiliar, named
  // project must not inherit that change merely because a percentage matches.
  const parts=[...q.matchAll(/([\u3400-\u9fffA-Za-z0-9]{2,18})(?:项目|生产线|工厂|产业|公司|集团|厂家)/gu)]
  return parts.some(m=>!/(?:假设|如果|要是|假如|按原|请核实|查看|再算下|按实际|如果这个|这|该|那|本|原|旧|老|新|这个|那个|哪个|上个|上次|之前|本次|哪家|这家|那家|那条|这条|拟建|招商|当地|园区|全县|落地|之前的|原来的|原定的|上次的|当时的|刚才的|之前那个|为什么|再引进|引进|先前的|一个|当前|重点|[零一二三四五六七八九十0-9]个)$/.test(m[1]))
}
export function matchHistory(b:Book,q:string){
  if(!historyQuery(q))return
  const rates=recalledRates(q)
  const usable=b.inquiries.filter(actualCase).filter(t=>rates.length?t.versions.some(v=>quoteMatches(v,rates)):t.versions.length>1)
  const group=unique(usable.map(x=>x.sid))
  if(group.length===1)return group[0]
}
export const waitingQuery=(q:string)=>/哪几家.*(一起|反馈|提过|提到|在等|抱怨|打样|排队)|几家.*(诉求|共同|相同|反映|卡在)|共同.*(反馈|难题|问题|说过)|都[在等]*(抱怨|反映|等.*什么)|哪.*(也在等|也遇到)|其他企业.*(说|提|反馈|类似|也在等|一样)|等了多久/.test(q)
export function tracePrior(b:Book,a:Assessment,question:string){
  const q=question.replace(/\s/g,'')
  if(!historyQuery(q))return
  const rates=recalledRates(q)
  const cases=b.inquiries.filter(t=>t.sid===a.s.id&&actualCase(t)&&t.versions.length>1&&t.versions.at(-1)?.signature===a.signature)
  const rank=(t:Inquiry)=>t.versions.length+(b.actions.some(x=>x.inquiry===t.id&&x.kind==='meet')?8:0)+(rates.length&&t.versions.slice(0,-1).some(v=>quoteMatches(v,rates))?20:0)
  const main=cases.sort((x,y)=>rank(y)-rank(x))[0]
  if(!main)return
  const latest=main.versions.at(-1)!
  const prior=main.versions.slice(0,-1)
  const named=prior.find(v=>quoteMatches(v,rates))
  const first=/最初|原来|当初|最早|初判|回访前|刚开始|一开始|第一版|第1版/.test(q)
  const baseline=named??(first?prior[0]:prior.findLast(v=>v.load!==latest.load||v.gate!==latest.gate||v.verdict!==latest.verdict)??prior.at(-1)!)
  const carried=baseline.refs.filter(id=>latest.refs.includes(id))
  const added=b.facts.filter(f=>latest.refs.includes(f.id)&&!baseline.refs.includes(f.id))
  const cause=added.findLast(f=>f.metric==='open')??added.findLast(f=>f.interview)??added.at(-1)
  const org=a.orgs.find(o=>o.id===cause?.org)
  const meet=b.actions.findLast(t=>t.inquiry===main.id&&t.kind==='meet'&&(t.status==='withdrawn'||t.status==='paused'))
  const beforePrice=explainAmount(baseline,a.s)
  const afterPrice=explainAmount(latest,a.s)
  const preserved=a.resources.every(r=>r.rest!=null&&r.rest>=0&&r.refs.length>0&&r.refs.every(id=>carried.includes(id)))
  const holding=preserved?'厂房与电力的依据未变，仍够用。':carried.length?'沿用 '+carried.length+' 条仍适用的依据。':''
  const intro=baseline.title+'。'+baseline.line
  const order=latest.title+'。'+latest.line
  const delta=latest.reason.replace(/[。，\s]+$/,'')
  const row=cause?.metric==='open'&&org?a.rows.find(x=>x.org.id===org.id):undefined
  const one=!!row&&!row.missing&&row.gross.fact&&carried.includes(row.gross.fact.id)&&Math.abs((row.gross.n??0)-row.amount-(baseline.volume-latest.volume))<1e-6
  const moved=one?row.org.name+'报的 '+num(row.gross.n,3)+' '+a.s.unit+'是外协总量。'+(cause?.correction?'经办人将可转量校订为':cause?.interview?'回访后可转量按':'更新后按可转')+' '+num(row.amount,3)+' '+a.s.unit+'计'+(row.bound.n!=null?'，另有 '+num(row.bound.n,3)+' '+a.s.unit+'已指定供方':'')+'。':delta+'。'
  const action=meet?'原约谈已'+(meet.status==='paused'?'暂停':'撤回')+'。':''
  const note=holding+action
  const summary=(baseline.load!=null&&latest.load!=null?'之前按 '+num(baseline.volume,3)+' '+a.s.unit+' ÷ '+num(baseline.capacity,3)+' '+a.s.unit+' 暂计 '+pct(baseline.load,baseline.gate)+'。':'当时'+intro)+'\n'+moved+'现在'+order+'\n'+note
  const references=unique([...baseline.refs,...latest.refs])
  const trace:SourceTool={name:'回查历次研判',text:['当时的判断。'+intro, '原计算。'+beforePrice,'变动。'+moved,'目前的判断。'+order, '现行计算。'+afterPrice,note].join('\n'),refs:references,
    pair:{inquiry:main.id,baseline,latest,cause:cause?.id,action:meet?.id,holding}}
  return {trace,summary:summary.trim()}
}
export function explainAmount(v:Version,s:Industry){
  return v.load!=null&&v.capacity?num(v.volume,3)+' '+s.unit+' ÷ '+num(v.capacity,3)+' '+s.unit+' × 100% = '+pct(v.load,v.gate):v.line
}
export function gateSource(a:Assessment){
  const f=a.gate.fact
  if(!f)return '还没有可用的约谈门槛记录。请项目方补充书面条件，暂不能据此判断。'
  return (a.lead?.name??'项目方')+'提出的约谈条件是 '+pct(a.gate.n)+'。根据《'+f.source+'》'+f.date+' 的记录，原话是“'+f.quote+'”\n这一条件只适用于此项目，不参与县域分型。'+(a.threshold!=null?'按该项目年产能，达到 '+num(a.threshold,3)+' '+a.s.unit+'才到约谈线。':'还缺项目产能口径。')
}
