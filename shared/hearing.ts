import {interviewLedger,makeDraft,takeNotes} from './extract.ts'
import {differentPeriod} from './period.ts'
import {displayValue,label,num,pct} from './format.ts'
import {pivot,tryOpen,direct,type Pivot} from './dispatch.ts'
import {directionSheet,proposal} from './mandate.ts'
import {onFile,city,away,findOrg} from './flows.ts'
import {survey} from './survey.ts'
import {diagnose} from './analysis.ts'
import {preferredCase} from './memory.ts'
import type {Book,Dialogue,Draft,Inquiry} from './types.ts'

/** Resolve this short, actionable request against a single pending meeting.
 * Comparisons, new investment questions and mixed cases still use Consult. */
export function meetingRequest(b:Book,words:string){
 const q=words.trim().replace(/\s/g,'')
 if(!q||!/明天|明日|今天|明早|约谈|谈|去不去|见|要不要招|要不要引|要招|还招|接着查|交给|研判/.test(q))return
 if(/(?:假设|如果|先按|改成|试算|万?吨|千伏|％|%|先别|语音|回访|纪要|暂停|暂缓|核实|别的|新意向|选址条件|为什么是|为什么选|算错|哪里找|对比|哪个产业)/.test(q))return
 const projects=b.sectors.map(s=>preferredCase(b,s.id)).filter(x=>!!x)
 const ranked=projects.flatMap(t=>{
   const p=pivot(b,t,true)
   if(!p)return []
   const match=q.includes(p.lead)||q.includes(p.lead.slice(0,2))||q.includes(p.a.s.name)||q.includes(p.a.s.line)||q.includes(p.buyer)
   const namedOther=b.orgs.some(o=>o.sid!==t.sid&&q.includes(o.name))||b.sectors.some(s=>s.id!==t.sid&&q.includes(s.name))
   return match&&!namedOther?[t]:[]
 })
 if(ranked.length===1)return ranked[0]
 if(!ranked.length&&/^(明天|今天|明早|这次|这场|那场).{0,8}(要不要|还要|还去|去不去|约谈|还谈|见不见)/.test(q)){
   const urgent=projects.filter(t=>{const p=pivot(b,t);return p&&p.active&&q.includes(p.meeting)})
   if(urgent.length===1&&!b.orgs.some(o=>o.sid!==urgent[0].sid&&q.includes(o.name.slice(0,2))))return urgent[0]
 }
}
export function hearing(b:Book,q:Inquiry,stay=false){
 const p=pivot(b,q,true)
 if(!p||!stay&&(p.a.impact||p.a.pilot))return
 const {row,a,required,unit}=p
 const task=directionSheet(b,q)
 const latest=q.versions.at(-1)!
 const receipt=row.open.fact
 const gate=row.gross.fact
 if(!gate||(!receipt&&!p.decisive))return
 const previous=q.versions.at(-2)
 const changed=!!(receipt&&previous&&latest.refs.includes(receipt.id)&&!previous.refs.includes(receipt.id)&&previous.capacity===latest.capacity&&previous.gate===latest.gate)
 const shift=changed&&previous.volume!==latest.volume
 const before=shift?previous.volume:a.volume
 const waiting=!receipt
 const appointment=a.actions.findLast(t=>t.inquiry===q.id&&t.kind==='meet')
 const call=receipt?.interview?b.interviews.find(k=>k.id===receipt.interview):undefined
 const needs=survey(a,row.org,p.anchor?.question)
 const file=onFile(b,a.s.id,q)
 const target=file&&findOrg(b,a.s.id,file.link)[0]
 const cityName=file&&city(away(file.link))
 const problem=diagnose(a)
 const justAsked=a.waits.find(w=>w.org.id===row.org.id)
 const crossCheck=!!(justAsked&&justAsked.delta>0&&a.slow.length>=2)
 const purpose=proposal(b,a.s.id)
 const canRebook=appointment?.status==='withdrawn'&&(a.verdict==='prepare'||a.verdict==='meet')&&!!receipt
 const directTrial=!!(a.bottleneck&&a.readiness&&a.verdict==='hold'&&problem.preferred==='pilot')
 const outcome=tryOpen(p,row.amount)
 return {p,task,latest,receipt,gate,changed,shift,before,previous,waiting,appointment,call,needs,file,target,cityName,problem,justAsked,crossCheck,purpose,directTrial,outcome,canRebook}
}
export type Hearing=NonNullable<ReturnType<typeof hearing>>
export function readsAsHypothesis(text:string){
 return /(?:先按|试算|按.+看看|如果|假设|假如|姑且|万一|暂按|假定|推算|试一试|估一估|要是|就按|不入库|别存|不要录|仅算|测算一下)/.test(text)
}
const spoken=(text:string,id:number,speaker:'officer'|'company'='company'):Dialogue=>({id:String(id),offset:id,kind:'recorded',text,speaker})
const annual=/明年|未来\s*(?:12|十二|一|1)\s*(?:个?月|年)|新一年|接下来一年|全年|一年内|一年能|一年可以|年可转|按年|年合计|年转单|下年度|下一年|年度可转|年度量/
/** A direction to the assistant is not part of the enterprise's quote. */
export function noteText(phrase:string){
 return phrase.trim()
   .replace(/^(?:梦泽[，, ]*)?(?:请)?(?:先别打|先不打|先别问|不要打|先别回访|先不回访|先不用打|不用打|先暂停)(?:电话|给他|给她)?[。！,，\s]*/,'')
   .replace(/^(?:我(?:这里|这边|手头)?(?:刚收到|有|刚拿到|拿到|收到)|这是|补充)?(?:一份|一条|一个)?(?:新(?:的)?)?(?:会议纪要|走访纪要|纪要|新材料|新记录)(?:原文|里写着|上说|写的是|如下|里说)?[：:。！,，\s]+/,'')
   .trim()
}
export function reportsQuantity(text:string,p:Pivot){
 const s=text.trim()
 if(!s.includes(p.unit)||readsAsHypothesis(s)||/[?？]|怎么办|怎么证明|有没有|能不能|要不要|为什么|该不该|相差|原因|有多少/.test(s))return false
 return /(?:可|能|可以|打算|计划|意向|不能)转|转回本地|指定采购/.test(s)&&(annual.test(s)||/按月|上月|单月|上个月|这批|经理说|月度|他刚|刚才.*回复|本人说|核对后/.test(s))
}
const revision=/(?:不对[，,]?|更正(?:为|一下)?|应该是|应为|说错了?[，,]?|实际(?:上)?(?:能转|可转|只|是)|改口(?:说)?|准确(?:数字|地说)是?)/
// Read corrections in speaking order. A new, explicit value may supersede
// an earlier statement. Two unreconciled annual figures require a decision.
function annualStatements(body:string,p:Pivot){
 const rows:string[]=[]
 const amounts=new Set<number>()
 let carried=''
 for(const line of body.split(/\n+/).filter(Boolean)){
   const last=[...line.matchAll(new RegExp(revision.source,'g'))].at(-1)
   const cut=last?.index??0
   if(cut>0&&line.slice(0,cut).includes(p.unit)&&line.slice(cut).includes(p.unit)){
     rows.push(line.slice(0,cut),line.slice(cut))
   }else rows.push(line)
 }
 for(const line of rows){
   for(const sentence of line.split(/[，。；！？;]|,(?!\d{3})/).filter(Boolean)){
     if(revision.test(sentence))amounts.clear()
     if(/年度|一年|半年|上月|每月|个月|明年|年可转|去年|全年|季度|这批|每批|单月|今年|每周/.test(sentence))carried=sentence
     if(!sentence.includes(p.unit)||!/转|给本地|能动|自行采购|自己定/.test(sentence)||differentPeriod(carried,'','未来一年',p.unit))continue
     const v=takeNotes(sentence,p.a.s).find(x=>x.metric==='open')
     if(typeof v?.value==='number')amounts.add(v.value)
   }
 }
 return {rows,conflicting:amounts.size>1}
}
export function minute(b:Book,p:Pivot,words:string,byYear=false){
 const body=words.trim()
 const unit=p.unit
 const question='未来一年，扣除指定采购后，能转回本地多少'+unit+'？'
 const lines:Dialogue[]=[spoken(question,0,'officer')]
 const {rows,conflicting}=annualStatements(body,p)
 for(const s of rows)lines.push(spoken(s,lines.length))
 const ledger=interviewLedger(lines,p.a.s)
 const amount=ledger.notes.find(t=>t.metric==='open')
 const lock=ledger.notes.find(t=>t.metric==='bound')
 const value=typeof amount?.value==='number'?amount.value:undefined
 const restricted=typeof lock?.value==='number'?lock.value:undefined
 const test=direct(b,p,body)
 const other=b.orgs.find(o=>o.id!==p.row.org.id&&o.kind==='本地企业'&&!(p.a.providers.some(t=>t.id===o.id)&&['转给','交给','转到'].some(t=>body.includes(t+o.name.slice(0,2))))&&(body.includes(o.name)||o.name.length>2&&body.includes(o.name.slice(0,2))&&!o.name.startsWith(b.area.slice(0,2))))
 const trial=readsAsHypothesis(body)
 const candidate=trial&&test?.kind==='test'?test.value:value
 const proposedMax=restricted!=null&&restricted>=0?Math.max(0,p.gross-restricted):p.max
 const oldRestriction=p.row.bound.fact
 const obsolete=restricted==null&&value!=null&&value>p.max&&value<=p.gross?oldRestriction:undefined
 const preview=candidate!=null?tryOpen({...p,max:proposedMax},candidate):undefined
 const decision=preview?(preview.enough?'覆盖率可达 '+pct(preview.rate,p.rate)+'，仍够约谈。':'覆盖率降到 '+pct(preview.rate,p.rate)+'，还差 '+num(-preview.diff,3)+' '+unit+'。'):''
 const notes=ledger.notes.filter(n=>['open','bound','lead','goal'].includes(n.metric))
 const prior=p.a.usable.findLast(f=>f.org===p.row.org.id&&f.trust==='verified'&&notes.some(n=>n.metric===f.metric&&n.value!==f.value))
 const past=ledger.other
 const qualifier=rows.at(-1)??''
 const laterScope=/(?:这|那|上面|上述|所说|刚才|该)(?:个)?(?:量|数字|数据|数|笔|批)?(?:说的|指的)?(?:只|仅)?是(?:上个?月|一个月|单月|月度|每月|这批|这单|上季度|第一季度|过去一年|去年的|今年的)/.exec(qualifier)
 const monthly=laterScope?differentPeriod(laterScope[0],'','未来一年',unit,value):undefined
 const lastEvidence=rows.findLast(r=>r.includes(unit))??''
 const disputed=/[?？]|能否|是否|[行可]不[行可]|[能可]不[能可]|吗[。！\s]*$|多少才|还没(?:说|确认)|可能|不一定|不确定|没把握|说不准|有待确认|待核(?:实|对|定)|约莫|大概|大约|预计|预估|左右|暂估|约\s*[0-9一二两三四五六七八九十百千万]|上限|不低于|下限|至少|最高|至多/.test(lastEvidence)&&value!=null
 const negative=/[-−负]\s*[0-9零一二两三四五六七八九十百千万亿]+/.test(lastEvidence.replace(/\b\d{4}-\d{1,2}-\d{1,2}\b/g,''))
 const uncertain=!trial&&disputed
 const isYear=byYear||annual.test(amount?.quote??'')||annual.test(body)&&!past
 let needsRelease:typeof oldRestriction
 let kind:'empty'|'test'|'ask'|'ready'|'scope'|'conflict'='ask',title='还要问清可转量',next=question
 if(!body){
    kind='empty';title='先不打，我来读纪要'
    next='我会找出可转的数量、期限和指定采购。已经说清的内容不重复问。'
 }else if(other){
    kind='conflict';title='这份材料还提到了'+other.name
    next='需要单独列出'+p.buyer+'的转单数量，避免混算。'
 }else if(negative){
    kind='conflict';title='需要一个明确的可转数量'
    next='不能用负数或区间更新档案。'+question
 }else if(monthly){
    kind='scope';title='这条补充改变了时间范围'
    next='已排除'+monthly.period+'数量。'+question
 }else if(conflicting){
    kind='conflict';title='纪要里有两种可转量'
    next='请补充一句“更正为……”并写明年度，或删去已失效的数量。'
 }else if(ledger.clarify&&value==null){
    const part=ledger.clarify
    kind='scope';title=part.volume!=null?num(part.volume,3)+' '+unit+'是'+part.period+'数':'还要问清时间范围'
    next='这条先留作原话，不折算成年量。'+question
 }else if(test?.kind==='clarify'&&value==null&&restricted==null){
    kind='scope';title='还不能计入年订单';next=test.reason
 }else if(obsolete&&value!=null){
    kind='conflict';needsRelease=obsolete
    title='先核对客户指定的 '+num(p.row.bound.n,3)+' '+unit
    next='要转 '+num(value,3)+' '+unit+'，至少要放开 '+num(value-p.max,3)+' '+unit+'。请补充哪些订单已获准更换供方。'
 }else if(preview&&(!preview.within||(restricted!=null&&preview.amount+restricted>p.gross+1e-6))){
    kind='conflict';title='数量和档案对不上'
    next='可转量加上指定采购，不能超过 '+num(p.gross,3)+' '+unit+' 外协。请先核对范围。'
 }else if(trial&&preview){
    kind='test';title='只试算，不改原安排';next=decision
 }else if(uncertain){
    kind='ask';title='这还是一个待确认的数'
    next='可先用于试算。要改约谈安排，需要企业明确未来一年的可转量。'
 }else if(prior){
    const item=notes.find(n=>n.metric===prior.metric)!
    kind='conflict';title=label(prior.metric,p.a.s)+'与已核记录不同'
    next='已核实 '+displayValue(prior,p.a.s)+'，这份纪要写的是 '+displayValue(item,p.a.s)+'。先核对凭证与时间范围。'
 }else if(value!=null&&preview){
    if(!isYear){
      kind='ask';title='这是哪段时间的 '+num(value,3)+' '+unit+'？'
      next='请确认这是未来 12 个月的可转量，还是某一个月、某一批的数量。'
    }else{
      kind='ready';title='年度口径已清楚，不必再打'
      next='读到 '+num(value,3)+' '+unit+' 可转。'+(past?'前面的'+past.period+'数已排除。':'')+'请核对原话，确认后交给招商决策重算。'
    }
 }else if(restricted!=null){
    title='只说了指定采购'
    next='扣除指定采购，剩余部分也未必能转回。'+question
 }
 return {kind,title,next,notes,value,restricted,preview:kind==='test'||kind==='ready'?preview:undefined,decision,
   quote:amount?.quote,other:monthly??past,isYear,trial,byYear,prior,uncertain,body,needsRelease,hideFigures:!!(negative||other||conflicting||monthly)}
}
export type Minute=ReturnType<typeof minute>
export function minuteDrafts(b:Book,p:Pivot,read:Minute,source:string):Draft[]{
 if(read.kind!=='ready'||!source.trim())return []
 return read.notes.map(n=>({
   ...makeDraft(b,p.row.org.id,n.metric,n,true),quote:read.body||n.quote,
   source:source.trim(),origin:'资料摘录' as const,trust:'reported' as const,
   scope:n.metric==='open'&&read.byYear?'经办人确认 · 未来 12 个月可转量':makeDraft(b,p.row.org.id,n.metric).scope,
 }))
}
