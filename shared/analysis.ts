import {focusGoal} from './planning.ts'
import { returnCheck } from './rework.ts'
import { followUp } from './purchase.ts'
import { county } from './study.ts'
import { defaultRules } from './catalog.ts'
import type { Action, Book, Fact, Id, Industry, Metric, Organization, Plan, Verdict, Version } from './types.ts'
import { compact, currentFacts, expired, label, num, pct, unique, id, today } from './format.ts'

export interface Gap {
  org: Organization
  metric: Metric
  why: string
  question: string
  refs: Id[]
  type: '冲突' | '过期' | '待问' | '口径不符' | '待核实'
  weight: number
}
export interface Datum {
  n?: number
  fact?: Fact
  refs: Id[]
  issue?: Gap['type']
}

function checksum(items: unknown[]) {
  const str = JSON.stringify(items)
  let v = 2166136261
  for(let i=0;i<str.length;i++) v = Math.imul(v ^ str.charCodeAt(i), 16777619)
  return (v>>>0).toString(36)
}
export function lookup(book: Book, sid: string, day = today()) {
  const s = book.sectors.find(s=>s.id===sid)
  if(!s) throw new Error('找不到产业')
  const orgs = book.orgs.filter(o=>o.sid===sid)
  const facts = currentFacts(book.facts.filter(f=>f.sid===sid))
  const park = orgs.find(o=>o.kind==='园区')
  const leads = orgs.filter(o=>o.kind==='招商线索')
  const local = orgs.filter(o=>o.kind==='本地企业')
  const office = orgs.find(o=>o.kind==='产业部门') ?? park
  const providers = orgs.filter(o=>o.kind==='服务机构' || (o.kind==='本地企业' && facts.some(f=>f.org===o.id && (f.metric==='supply'||f.metric==='slots'))))
  const usable = facts.filter(f=>!expired(f,day) && f.trust!=='inferred')
  const get = (org: Organization|undefined, m:Metric):Datum => {
    if(!org) return {refs:[],issue:'待问'}
    const values = facts.filter(f=>f.org===org.id && f.metric===m && typeof f.value==='number')
    const live = values.filter(f=>!expired(f,day))
    const usable = live.filter(f=>f.trust!=='inferred')
    if(!usable.length) return {refs:values.map(f=>f.id), issue:live.length?'待核实':values.length?'过期':'待问'}
    const refs = usable.map(f=>f.id)
    if(new Set(usable.map(f=>f.value)).size>1) return {refs, issue:'冲突'}
    const fact = usable.findLast(f=>f.trust==='verified') ?? usable.at(-1)!
    return {refs,n:Number(fact.value),fact}
  }
  return {s,orgs,park,office,leads,local,providers,facts,get,usable}
}
export function assess(book: Book, sid: string, plan?: Partial<Plan>, day = today()) {
  const context = lookup(book,sid,day)
  const {s,leads,local,park,get,office,facts,usable,providers} = context
  const lead = leads.find(l=>plan?.org===l.id)??leads[0]
  const gaps: Gap[]=[]
  function ask(org:Organization|undefined,metric:Metric,r:Datum,why:string,question:string,weight:number) {
    if (!org) return
    const type = r.issue??'待核实'
    gaps.push({org,metric,type,why,question,refs:r.refs,weight:weight+(type==='冲突'||type==='口径不符'?45:type==='过期'?15:0)})
  }
  const capacity = get(lead,'capacity'), gate = get(lead,'gate')
  const cap=plan?.capacity ?? capacity.n ?? null
  const rate=plan?.gate ?? gate.n ?? null
  const threshold = cap!=null && rate!=null ? +(cap*rate/100).toFixed(6) : null
  if(cap==null)ask(lead,'capacity',capacity,'缺少年设计产能','拟投产的这条线，设计年产能是多少？',85)
  if(rate==null)ask(lead,'gate',gate,'缺少企业筛选条件','本地订单至少要覆盖年产能的百分之多少，才考虑落地？',85)
  const rows=local.map(org=>{
    const gross=get(org,'gross'), bound=get(org,'bound'), open=get(org,'open')
    const override=plan?.org===org.id?plan?.open:plan?.transfers?.[org.id]
    const hypothetical=override!=null
    if(hypothetical){open.n=override;open.issue=undefined;open.fact=undefined}
    const refs=unique([...gross.refs,...bound.refs,...open.refs])
    if(!refs.length&&!hypothetical) {
      if(facts.some(f=>f.org===org.id&&f.metric==='demand')) ask(org,'open',open,'有需求记录，缺少量级','未来一年可交给本地的订单有多少？',48)
      return null
    }
    const release=hypothetical&&gross.n!=null&&override<=gross.n?Math.max(0,override+(bound.n??0)-gross.n):0
    const isMismatch = gross.n!=null && ((open.n??0)+(bound.n??0)-release>gross.n+1e-6)
    const conflict = [gross,open,bound].some(v=>v.issue==='冲突')
    const problem = isMismatch || conflict
    let amount = 0
    let basis = ''
    let estimated = false
    let missing = false
    let isVerified = false
    if(problem) {
      const m: Metric = gross.issue==='冲突'?'gross':bound.issue==='冲突'?'bound':'open'
      ask(org,m,{refs,issue: isMismatch?'口径不符':'冲突'},isMismatch?'可转量与锁定量相加超过外协总量':'同一指标存在不一致记录','请按同一年度和口径，分别确认外协总量、锁定量和可转单量。',105)
      missing=true; basis='暂不计入'
    } else if(open.n!=null) {
      amount=open.n; isVerified=open.fact?.trust==='verified'
      basis=hypothetical?(release?'假设释放 '+num(release)+' '+s.unit+' 锁定量':'假设转单量'):isVerified?'已核实':open.fact?.correction?'经办人校订':'企业口述'
      if(!isVerified&&!hypothetical) ask(org,'open',open,open.fact?.correction?'已按经办人校订量重算，仍需凭证':'企业已说明可转单量，还缺少订单佐证','能否提供脱敏排产表或可转单清单，核对可转数量？',38)
    } else if(gross.n!=null) {
      estimated=true
      amount=s.mode==='confirmed' ? 0 : Math.max(0,gross.n-(bound.n??0))
      basis=s.mode==='confirmed'?'未核不计':bound.n!=null?'扣除锁定量':'外协上限'
      ask(org,'open',{...open,refs},'外协总量不能直接当作可转单量',`${num(gross.n)} ${s.unit}外协里，扣掉客户指定供应商和长协，未来一年能转到本地的有多少？`,80+Math.min(15,gross.n/200))
    } else {
      missing=true;basis='缺少数量'
      ask(org,'open',{refs,issue:open.refs.length?open.issue:gross.issue},'没有有效的可转单记录','未来一年这类订单可转回本地的有多少？',82)
    }
    return {org,amount,open,gross,bound,refs,basis,estimated,missing,isVerified,release,hypothetical}
  }).filter(r=>r!=null)
  const baseVolume=+rows.reduce((a,x)=>a+x.amount,0).toFixed(6)
  const supplement=plan?.supplement??0
  const volume=+(baseVolume+supplement).toFixed(6)
  const verifiedVolume=+rows.reduce((a,x)=>a+(x.isVerified?x.amount:0),0).toFixed(6)
  const load=cap?+(100*volume/cap).toFixed(10):null
  const resources = (['power','space'] as const).map(m=>{
    const key=m==='power'?'needPower':'needSpace'
    const available=get(park,m),required=get(lead,key)
    const supplied=m==='power'?plan?.supplyPower:plan?.supplySpace
    const more=m==='power'?plan?.plusPower:plan?.plusSpace
    if(supplied!=null){available.n=supplied;available.issue=undefined}
    else if(more!=null&&available.n!=null)available.n=available.n+more
    const need=plan?.[key]??required.n
    if(available.n==null)ask(park,m,available,'需要复核园区余量',`扣除已预留资源，${label(m)}还有多少？`,55)
    if(need==null)ask(lead,key,required,'项目还没报齐用量',`按本期建设规模，${label(key)}是多少？`,52)
    const rest=available.n!=null && need!=null?+(available.n-need).toFixed(6):null
    return {m,key,available,required,need,rest,refs:unique([...available.refs,...required.refs])}
  })
  const blocked=resources.filter(r=>r.rest!=null&&r.rest<0)
  for(const r of blocked){
    const u=r.m==='power'?' kVA':' ㎡'
    const reason=label(r.m)+'还缺 '+num(-r.rest!)+u
    const question=r.m==='power'?'现有配电预留能释放多少？如需增容，最早何时到位？':'还有可连片交付的厂房吗？改造需要多长时间？'
    ask(park,r.m,{refs:r.refs,issue:'待核实'},reason,question,66)
  }
  const unclear=resources.some(r=>r.rest==null)
  const pending=rows.filter(r=>r.estimated || r.missing)
  const noData=!rows.length || rows.some(r=>r.missing) || cap==null || rate==null
  const short=threshold!=null&&volume<threshold
  const upperUnknown=rows.some(r=>r.estimated&&s.mode==='confirmed')
  let verdict:Verdict = blocked.length?'blocked':noData||upperUnknown?'check':short?'hold':pending.length||unclear||verifiedVolume<(threshold??0)?'prepare':'meet'
  const deficit=threshold==null?null:+(threshold-volume).toFixed(6)
  const support = blocked.length ? blocked.map(r=>label(r.m)+'缺 '+num(-r.rest!)+(r.m==='power'?' kVA':' ㎡')).join('、') : unclear?'承接条件仍待核实':'厂房和电力余量均够用'
  const waits = local.map(org=>{
    const current=get(org,'lead'),target=get(org,'goal')
    if(current.n==null&&target.n==null&&!current.refs.length&&!target.refs.length) return
    if(current.n==null)ask(org,'lead',current,'缺少近期交付记录',`从下单到${s.process}完成，现在平均要等几天？`,43)
    if(target.n==null)ask(org,'goal',target,'需要对齐目标交期',`${s.process}多长时间能满足排期？`,43)
    if(current.n==null||target.n==null)return
    return {org,current:current.n,target:target.n,delta:current.n-target.n,refs:unique([...current.refs,...target.refs])}
  }).filter(w=>w!=null)
  const slow=waits.filter(w=>w.delta>0).sort((a,b)=>b.delta-a.delta)
  const getAvg=(items:number[])=> items.length?+(items.reduce((a,v)=>a+v,0)/items.length).toFixed(1):null
  const waitAvg=getAvg(slow.map(w=>w.current)),targetAvg=getAvg(slow.map(w=>w.target))
  const capacityByProvider=providers.map(o=>{
    const available=get(o,'slots'),unitHours=get(o,'batchHours')
    const batches=available.n!=null&&unitHours.n?Math.floor(available.n/unitHours.n):null
    return {o,available,unitHours,batches}
  }).sort((x,y)=>(y.batches??-1)-(x.batches??-1)||(y.available.n??0)-(x.available.n??0))
  const provider=capacityByProvider[0]?.o
  const slots=get(provider,'slots'),batchHours=get(provider,'batchHours')
  const maxBatches=capacityByProvider[0]?.batches??null
  const actions=book.actions.filter(a=>a.sid===sid)
  const pilots=actions.filter(a=>a.kind==='pilot')
  const pilot=pilots.findLast(a=>a.status==='open'||a.status==='paused')
  const finished=pilots.filter(a=>a.status==='done'&&a.outcome?.days!=null).toReversed().sort((a,b)=>b.outcome!.at.localeCompare(a.outcome!.at))
  const result=finished[0]
  const target=slow.length?Math.min(...slow.map(r=>r.target)):null
  const effectiveGoal=result?.target??target
  const rules=s.rules??defaultRules
  const measured=impactOf(result,effectiveGoal,result?.baseline??waitAvg,result?.plannedSamples??rules.samples,finished)
  const check=returnCheck(result,s,context.orgs,measured?.goal,provider,maxBatches,slow.map(w=>w.org.id))
  const impact=measured&&{...measured,check,title:check?.title??measured.title,note:measured.note+(check?.focus??'')}
  const completedTrial=!!(impact?.met&&impact.quality&&impact.enough&&impact.withinBudget)
  const purchase=completedTrial?followUp(book,s,result,rows,day):undefined
  const bottleneck=slow.length>=rules.common
  const testBatches=Math.max(slow.length,rules.samples)
  const trialHours=batchHours.n!=null?+(testBatches*batchHours.n).toFixed(2):null
  const readiness=maxBatches!=null&&maxBatches>=testBatches
  const capacityShortfall = maxBatches!=null&&maxBatches<testBatches
  if(bottleneck&&provider){
    if(!slots.fact)ask(provider,'slots',slots,'试单前还要核实可用机时','下一月可以稳定留给本地企业多少小时？',58)
    if(!batchHours.fact)ask(provider,'batchHours',batchHours,'要估算可以容纳几批试单','每批含换线和检验，实际占用设备多少小时？',56)
  }
  const nextPilot=bottleneck&&readiness ? '组织'+s.service+'试单':bottleneck?'核对本地'+s.process+'能力':'核对企业需求'
  const leadName=lead?.name||'项目方'
  const labelLine=s.line
  const titles:Record<Verdict,string>={
    hold:'暂缓引进'+labelLine,
    blocked:'先补承接缺口，暂缓洽谈',
    check:'关键数据待核，先不定去留',
    prepare:'可先约谈，暂不承诺落地',
    meet:'建议推进'+leadName+'对接',
  }
  const title=titles[verdict]
  const nextMap:Record<Verdict,string>={
    hold:pilot?'跟进'+pilot.title:purchase?.status??impact?.title??nextPilot,
    blocked:'请园区核实'+blocked.map(r=>label(r.m)).join('和'),
    check:'补齐关键证据',
    prepare:'预约'+leadName+'，核实转单条件',
    meet:'约见'+leadName+'，核对投产计划',
  }
  if(!lead) nextMap.check='补录拟招项目与产能'
  if(!rows.length&&lead) nextMap.check='补录本地企业的可转单需求'
  const line = verdict==='blocked'?support+'。':verdict==='check'?
    !lead?'还没有目标项目，无法测算订单覆盖率。':!rows.length?'还没有本地企业订单量，先查下游需求。':upperUnknown?'按仅计已知转单量的口径，仍有企业需要核实。':'现有记录不足或相互矛盾，不能确定订单覆盖率。':
    `${supplement?'计入新增意向后，合计':pending.length?'按外协上限暂计':'按现有转单口径'} ${num(volume,3)} ${s.unit}，覆盖设计产能的 ${pct(load,rate)}，${short?'比':'达到'} ${pct(rate)} ${short?'的约谈门槛还差 '+num(deficit,3)+' '+s.unit:'的约谈门槛'}。`
  const newOrderCheck=supplement?'先核对买家、订单年度和指定供方，排除与已有订单重叠的部分。':''
  const releaseTerms=newOrderCheck+rows.filter(r=>r.release>0).map(r=>'需先取得客户同意，释放'+r.org.name+'的 '+num(r.release)+' '+s.unit+' 锁定量。').join('')
  const relevant=unique([...rows.flatMap(r=>r.refs),...resources.flatMap(r=>r.refs),...capacity.refs,...gate.refs])
  for(const f of facts){
    if(gaps.some(g=>g.refs.includes(f.id)))continue
    const org=context.orgs.find(o=>o.id===f.org)
    if(expired(f,day)) ask(org,f.metric,{issue:'过期',refs:[f.id]},f.scope+'已超过记录有效期',`${f.scope}的最新情况如何？`,20)
    else if(typeof f.value==='number'){
      const v=get(org,f.metric)
      if(v.issue==='冲突'||v.issue==='待核实')ask(org,f.metric,v,'需要可核对的原始材料',`请核实${label(f.metric,s)}的口径和数值。`,32)
    }
  }
  gaps.sort((a,b)=>b.weight-a.weight)
  const sig=checksum([verdict,cap,rate,volume,verifiedVolume,rows.map(r=>[r.org.id,r.amount,r.basis]),resources.map(r=>[r.rest,r.need]),relevant, s.mode])
  return {...context,goal:focusGoal(book),study:county(book),office,facts,usable,lead,cap,rate,capacity,gate,threshold,rows,baseVolume,supplement,volume,verifiedVolume,load,resources,blocked,unclear,pending,deficit,support,verdict,
    waits,slow,waitAvg,targetAvg,target,rules,bottleneck,completedTrial,purchase,provider,slots,batchHours,trialHours,testBatches,maxBatches,capacityShortfall,capacityByProvider,actions,pilot,result,impact,readiness,
    title,next:supplement?'先查新买家的订单依据，核实前维持原安排':nextMap[verdict],line:line+releaseTerms,releaseTerms,gaps,relevant,signature:sig}
}
export type Assessment=ReturnType<typeof assess>
export function impactOf(a: Action|undefined, goal:number|null, baseline:number|null, samples=3, series:Action[]=[]){
  const out=a?.outcome
  if(!out || out.days==null || goal==null) return
  const late=out.deliveries?.filter(d=>d.days>goal)??[]
  const met=out.days<=goal&&!late.length
  const quality=out.pass!=null && out.count!=null && out.pass===out.count
  const withinBudget=out.cost==null||a?.plannedCost==null||out.cost<=a.plannedCost
  let accepted=0
  for(const row of series.length?series:[a!]){
    const r=row.outcome!
    if(row.target!==a?.target||row.org!==a?.org||r.days==null||r.days>goal||r.deliveries?.some(d=>d.days>goal)||r.pass!==r.count||
       (r.cost!=null&&row.plannedCost!=null&&r.cost>row.plannedCost))break
    accepted+=r.count??0
  }
  const enough=accepted>=samples
  const title=!quality?'查清未通过原因，再评估技改':!met?'核查排队环节，再评估技改':!withinBudget?'复核超支原因，再决定扩围':enough?'扩大试单，复核稳定性':'再验证 '+Math.max(0,samples-accepted)+' 批，达标后再扩围'
  const improvement=baseline!=null?+(baseline-out.days).toFixed(2):null
  const note=(improvement!=null?improvement===0?'与调查时交期相同，':'比需求调查时平均'+(improvement>0?'缩短 ':'增加 ')+num(Math.abs(improvement))+' 天，':'')+(late.length?late.length+' 批超过 '+num(goal)+' 天目标。':(met?'达到 ':'未达到 ')+num(goal)+' 天目标。')+(!quality?'仍有批次未通过验收。':'')+(!withinBudget?'超过试点预算 '+num(out.cost!-a!.plannedCost!,2)+' 万元。':'')
  return {met,enough,quality,withinBudget,late,accepted,samples,title,note,improvement,baseline,goal}
}
export function snapshot(a: Assessment, reason: string, at:string):Version{
  return {id:id(), at,reason,verdict:a.verdict,title:a.title,line:a.line,next:a.next,load:a.load,volume:a.volume,verifiedVolume:a.verifiedVolume,threshold:a.threshold,capacity:a.cap,gate:a.rate,refs:a.relevant,signature:a.signature}
}
export function diagnose(a: Assessment) {
  const {get,office,park,provider,lead}=a
  const before=get(office,'outputBefore'),after=get(office,'output')
  const shareBefore=get(office,'shareBefore'),share=get(office,'share')
  const operating=get(office,'operating'),occupancy=get(park,'occupancy')
  const growth=before.n&&after.n!=null?+((after.n-before.n)*100/before.n).toFixed(1):null
  const diff=shareBefore.n!=null && share.n!=null?+(share.n-shareBefore.n).toFixed(2):null
  const kind=a.study.kind
  // Independent operating signals can redirect the investigation without
  // assigning a different county type.
  const operational=growth!=null&&growth<0&&occupancy.n!=null&&occupancy.n<a.rules.occupancy?'存量盘活':
    operating.n!=null&&operating.n<a.rules.operating?'投产留存':
    (diff!=null&&diff<0)||(share.n!=null&&share.n<a.rules.localShare)?'本地配套':a.bottleneck?'交期瓶颈':null
  const initial=operational==='存量盘活'?'核查闲置厂房和老企业订单':operational==='投产留存'?'核查项目投产与流失':operational==='本地配套'?'核实本地配套缺口':operational==='交期瓶颈'?'查清'+a.s.process+'延误原因':a.study.focus
  const challenged=!!operational&&kind!=='待定'&&!(operational==='存量盘活'&&kind==='衰退型'||operational==='投产留存'&&kind==='过流型'||['本地配套','交期瓶颈'].includes(operational)&&kind==='依附型')
  const action = a.pilot?.title ?? a.purchase?.status ?? a.impact?.title ?? (a.bottleneck ? (a.readiness?'组织'+a.s.service+'试单':a.capacityShortfall?'评估'+a.s.solution:'核对本地'+a.s.process+'能力') : a.blocked.length?'核实'+(a.park?.name||'园区')+'的要素兑现时间':initial)
  const headline = a.pilot?'跟进'+a.pilot.title:a.purchase?.status??a.impact?.title??(a.bottleneck?`${a.slow.length} 家企业都在等${a.s.process}`:initial)
  const sub = a.impact ? a.impact.note+(a.purchase?' '+a.purchase.desc:'') : a.bottleneck?`平均要 ${num(a.waitAvg)} 天，企业希望 ${num(a.targetAvg)} 天交付。` + (a.readiness?`${a.provider?.name}每月还有 ${num(a.slots.n)} 小时空档。`:a.capacityShortfall?'本地机时只够 '+a.maxBatches+' 批，原试点规模无法排入。':'可用机时还要核实。'): kind==='待定'&&!operational?a.study.short+'。请补同口径的年度数据和出处。': `从${a.s.name}的产值、配套和投产记录入手。`
  const refs=unique([...([before,after,shareBefore,share,operating,occupancy].flatMap(x=>x.refs)),...(a.purchase?[a.purchase.expected.id,...(a.purchase.invoice?[a.purchase.invoice.id]:[]),...(a.purchase.orders?.refs??[])]:[])])
  const trialDays=get(provider,'trialDays'),retrofitDays=get(provider,'retrofitDays'),newDays=get(lead,'newDays'),cost=get(provider,'trialCost')
  const paths=[
    {key:'meet' as const,name:'增量招商',days:newDays.n,reason:a.verdict==='hold'?'转单量低于约谈门槛，新增产能有闲置风险。':a.verdict==='meet'?'现有订单和园区余量支持进一步约谈。':a.verdict==='blocked'?a.support+'。':'先核订单和承接条件，不先承诺落地。',refs:unique([...newDays.refs,...a.relevant])},
    {key:'upgrade' as const,name:'本地技改',days:retrofitDays.n,reason:provider?`与${provider.name}核算${a.s.solution}的工艺适配、设备投入和停机损失。`:'先找到有相近工艺和改造意愿的本地企业。',refs:unique([...retrofitDays.refs,...a.slots.refs,...a.batchHours.refs])},
    {key:'pilot' as const,name:'共享服务',days:trialDays.n,reason:a.readiness?`先借用${provider?.name}的闲置机时验证交期。${cost.n!=null?'试点预算 '+num(cost.n)+' 万元。':''}`:a.capacityShortfall?'按每批 '+num(a.batchHours.n)+' 小时估算，当前只够 '+a.maxBatches+' 批。先确认可锁定的排期。':'尚缺可共享的设备和机时，先查本地服务能力。',refs:unique([...trialDays.refs,...a.slots.refs,...a.batchHours.refs,...cost.refs,...a.slow.flatMap(w=>w.refs)])}
  ]
  if(a.purchase)paths[2].reason=a.purchase.n===0?'交样达标，采购还没发生。先查清价格与资质门槛，再考虑扩大服务。':a.purchase.n!=null?'已有首单，复购与旺季排期仍待核实。':'试单交期达标。先查真实采购，再用旺季订单检验能否稳定交付。'
  const orders=a.purchase?.orders
  if(orders&&orders.stage!=='empty')paths[2].reason=orders.next
  const check=a.impact?.check
  if(check){
    paths[1].reason='先由'+check.shop.name+'和'+check.buyer.name+'核对'+check.subject+'。重复出现同类问题，再比较设备改造的收益。'
    paths[2].reason=check.retry?'保留其余批次的合格记录，先用 '+num(a.batchHours.n)+' 小时复验'+check.buyer.name+'的样品。':'上轮存在'+check.plain+'批次。暂停新增批次，查验原始回单和返工记录。'
  }
  const preferred:'upgrade'|'meet'|'pilot'|undefined = a.purchase?.n===0||orders&&orders.stage!=='empty'?undefined:check?.retry?'pilot':check?undefined:a.impact&&(!a.impact.met||!a.impact.quality)?'upgrade':a.impact&&!a.impact.withinBudget?undefined:a.bottleneck&&a.readiness?'pilot':a.bottleneck&&a.capacityShortfall?'upgrade':a.verdict==='meet'?'meet':undefined
  if(preferred)paths.sort((x,y)=>Number(y.key===preferred)-Number(x.key===preferred))
  return {before,after,shareBefore,share,operating,occupancy,growth,diff,kind,initial,operational,challenged,action,headline,sub,refs,paths,preferred,cost}
}
export function priority(a: Assessment){
  const d=diagnose(a)
  const last=a.actions.filter(i=>i.status==='done').at(-1)
  const review=a.impact
  const repeat=a.purchase?.orders
  const unresolved=repeat&&['none','late','stale'].includes(repeat.stage)
  const resolved=a.completedTrial&&a.purchase?.n!==0&&!a.purchase?.stale&&!unresolved
  // Rank by a categorical investigation queue, then reach and actual delay.
  const rank=review&&!resolved?5:repeat?.cross&&!repeat.cross.closed?2:resolved?1:a.bottleneck?4:a.blocked.length||d.operational==='存量盘活'||d.operational==='投产留存'?3:a.gaps.some(g=>g.weight>60)?2:0
  const why=repeat&&repeat.stage!=='empty'?repeat.status:a.purchase?.n===0?'交付已改善，采购仍未发生':rank===5?'上轮试点仍有未解问题':rank===4?'多家企业卡在同一环节':rank===3?'项目落地或存量利用受阻':rank===2?'有影响决策的关键信息待核':rank===1?'已达试点目标，转入观察':'跟踪常规指标'
  const urgent=rank===5||rank===1||!!review
  // A chosen objective can bring a matching live issue to the front. It
  // cannot displace a failed pilot or promote a problem already resolved.
  const technical=/(检验|检测|首检|测量|计量|首件|精度|质量认证|性能验证)/.test(a.s.process+a.s.service+a.s.solution)
  const matching=!urgent&&(a.goal==='skills'?technical&&!!a.slow.length:
    a.goal==='opening'?!!a.blocked.length||d.operational==='投产留存':false)
  const theoryAligned=!urgent&&(a.study.kind==='依附型'?d.operational==='本地配套':
    a.study.kind==='过流型'?d.operational==='投产留存':a.study.kind==='衰退型'?d.operational==='存量盘活':a.study.kind==='共生型'?technical||!!a.blocked.length:false)
  const group=matching?4.4+rank*.085:rank
  const score=Math.round(group*1e6)+Math.min(a.slow.length,999)*1000+Math.min(999,Math.max(0,(a.waitAvg??0)-(a.targetAvg??0)))+(theoryAligned?.15:0)
  const reason=matching?(a.goal==='skills'?a.s.process+'尚有延误，需查技术协作条件':a.blocked.length?'项目的承接条件尚未兑现':'投产率低于观察线'):why
  return {d,score,last,why:reason,rank,matching,theoryAligned}
}
export const evidenceTag=(a:Assessment)=>checksum([a.signature,a.study.data,a.s.rules, a.facts.map(x=>[x.id,a.usable.includes(x)]),a.actions.map(x=>[x.id,x.status,x.outcome?.at])])
