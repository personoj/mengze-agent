import type {Assessment} from './analysis.ts'
import type {Organization,Id} from './types.ts'
import {displayValue,label,num,pct,unique} from './format.ts'

export type Role='project'|'buyer'|'provider'|'park'|'partner'
export type Visit={
  o:Organization, role:Role, why:string, question:string,
  expect:string, topic:string, artifact:string, refs:Id[],
  place:string, who:string, position:string, evidence:string,
  state:'先联系'|'可并行'|'备选'|'暂缓',text:string,blocked:boolean
}
type Topic=Pick<Visit,'why'|'question'|'expect'|'topic'|'artifact'|'refs'>

/** A contact is only proposed if the region already has a file for it.
 * Sort by what can change the pending decision. A place here is the recorded
 * contact location, not a spatial estimate or a promised visit. */
export function outreach(a:Assessment):Visit[]{
  const {s,provider,lead,park,impact,purchase}=a
  const blocker=a.blocked[0]
  const major=a.gaps.find(g=>g.weight>=70)
  const clarify=major?.org
  const blocked=a.verdict==='blocked'
  const paused=a.verdict==='hold'
  const prior=impact?.check
  const follow=purchase?.orders
  const buyer=a.rows.find(r=>r.org.id===purchase?.org.id)??a.rows.find(r=>r.open.fact?.interview)??a.rows.find(r=>!r.isVerified)??a.rows[0]
  const primary=blocked?park??lead:clarify??(paused?(follow?.latest?follow.who:prior?prior.shop:purchase?purchase.org:provider??buyer?.org):lead??provider??buyer?.org)
  const positions=[primary,blocked?lead:undefined,clarify&&clarify!==primary?clarify:undefined,!paused?lead:undefined,
    paused&&provider?provider:undefined,paused&&buyer?buyer.org:undefined,...a.providers,...a.leads.filter(x=>x!==lead),lead,park]
  const result:Visit[]=[]
  const brief=(o:Organization,role:Role):Topic=>{
    const proof=a.usable.filter(f=>f.org===o.id&&f.metric==='supply')
    const gap=a.gaps.find(g=>g.org.id===o.id)
    const refs=proof.map(f=>f.id)
    const row=a.rows.find(r=>r.org.id===o.id)
    if(follow?.latest&&follow.investigate&&o.id===follow.who.id)return {
      why:follow.desc,topic:follow.stage==='stayed'?'交叉核实':follow.stage==='late'?'拆解延期':'核实采购条件',artifact:follow.stage==='late'?'分段交付记录':'采购与签收凭证',
      question:follow.ask,expect:follow.next,refs:unique([...refs,...follow.refs,...(purchase?.invoice?[purchase.invoice.id]:[]),...(row?.refs??[])])
    }
    if(o===clarify&&major&&!blocked)return {
      why:major.why+'。'+(major.metric==='open'&&a.threshold!=null?'项目方至少要看到 '+num(a.threshold)+' '+s.unit+' 可转订单。':''),
      topic:major.metric==='open'?'核对转单量':'核对'+label(major.metric,s),question:major.question,
      artifact:major.metric==='open'?'脱敏采购清单':'书面核对记录',
      expect:major.metric==='open'?'把客户指定、长协和可自主采购的份额分开，再决定是否约项目方。':'按同一日期和口径核实，重新计算受影响的项目条件。',
      refs:unique([...major.refs,...(major.metric==='open'?[...a.capacity.refs,...a.gate.refs]:[])])
    }
    if(role==='park'){
      const issue=blocker??a.resources.find(r=>r.rest==null)
      const m=issue?.m==='space'?'厂房':'配电'
      const u=issue?.m==='space'?' ㎡':' kVA'
      const amount=issue&&issue.rest!=null?num(-issue.rest)+u:''
      return issue?{
        why:issue.rest!=null?'按一期需求，'+m+'还缺 '+amount+'。项目动工前要核实可以交付的时间。':'现有档案还不足以确定本期能交付多少'+m+'。',
        question:issue.rest!=null?'一期还差 '+amount+'，预留的'+m+'能释放多少？最早哪天能书面确认？':'扣掉已有项目的预留量，剩余'+m+'可以在什么时候交付？',
        topic:'查'+m+'兑现时间',artifact:issue.m==='power'?'供电接入意见':'厂房交付清单',refs:issue.refs,
        expect:'拿到可兑现的数量和日期，再请项目方确认能否分批启动。'
      }:{
        why:'现有厂房和电力数字可覆盖一期需求，仍需确认交付窗口。',topic:'复核承接条件',
        question:'厂房和电力能否在同一时点交付？园区还需要核对哪些准入条件？',
        artifact:'要素交付清单',expect:'把预留条件、兑现时间和负责单位写进项目清单。',refs:a.resources.flatMap(r=>r.refs)
      }
    }
    if(role==='project'){
      const reason=blocked?'园区尚有承接缺口。先查一期最低需求，避免把全部负荷当作启动条件。':paused?
        '可转订单覆盖 '+pct(a.load,a.rate)+'，低于 '+pct(a.rate)+' 约谈线。现阶段暂缓整线引进。':
        a.pending.length?'覆盖率 '+pct(a.load,a.rate)+' 含待核的外协量，正式选址前要核实订单。':
        a.load!=null?'按档案测算，现有订单覆盖 '+pct(a.load,a.rate)+'。'+(a.verdict==='meet'?'现有要素满足已知要求。':'还有口述数量或项目条件待核。'):'产能和订单仍待核清。'
      const max=a.rate?Math.floor(a.volume*100/a.rate):undefined
      const unit=blocker?.m==='power'?' kVA':' ㎡'
      const target=blocker?.m==='power'?'用电负荷':'厂房面积'
      return {
        why:reason,topic:blocked?'核对分期条件':paused?'保留分期备选':'核实选址节点',
        question:blocked?'一期全部开机需要 '+num(blocker?.need)+unit+'。能否分批启动？首批最低'+target+'是多少？':
          paused&&max?'如果把一期年产能压在 '+num(max)+' '+s.unit+' 以内，还能满足您的投资条件吗？':
          '一期产能、客户订单和投产时间有什么前提？正式选址前最想先核实哪一项？',
        artifact:blocked||paused?'分期投产清单':'选址与投产条件',
        expect:paused?'一期规模或可转订单有实质变化后，重新测算覆盖率，再决定是否恢复约谈。':
          blocked?'只把双方书面确认的分期需求用于下一次测算。':'确认投产节奏、要素条件和订单依据后，再预约现场踏勘。',
        refs:unique([...refs,...a.capacity.refs,...a.gate.refs,...(blocked?blocker?.refs??[]:a.rows.flatMap(r=>r.refs))])
      }
    }
    if(role==='provider'){
      const item=a.capacityByProvider.find(r=>r.o.id===o.id)
      const slots=item?.available.n,each=item?.unitHours.n
      const hours=each&&a.testBatches?each*a.testBatches:undefined
      const missing=hours==null||slots==null
      const enough=!missing&&hours<=slots
      const trial=a.bottleneck&&a.slow.length
      const refsAll=unique([...refs,...(item?.available.refs??[]),...(item?.unitHours.refs??[]),...a.slow.flatMap(r=>r.refs)])
      if(prior?.shop===o)return {
        why:prior.focus,topic:prior.verb,artifact:'返工与复验记录',
        question:'请对照上次回单核实'+prior.subject+'，本次能否留下双方确认的记录？',
        expect:prior.next,refs:unique([...(a.result?.refs??[]),...refsAll])
      }
      return {
        why:missing?'可供能力已经有线索，还缺排期及单批占用的原始记录。':trial?
          a.slow.length+' 家企业平均等 '+num(a.waitAvg)+' 天。试排需 '+num(hours)+' 小时，现有 '+num(slots)+' 小时可调配。':
          '档案记录了 '+num(slots)+' 小时闲置机时，可先核实能否承接本地'+s.process+'。',
        topic:!trial?'核对服务能力':missing?'查可用机时':enough?'锁定试单机时':'摸清技改空间',
        question:missing?'下个月能固定留出多少小时？含准备与检验，每批实际需要多少机时？':
          trial&&enough?'可以锁定 '+num(hours)+' 小时给 '+a.testBatches+' 批试单吗？从资料齐备到交样，能否控制在 '+num(a.target)+' 天内？':
          trial?'现有机时还差 '+num(hours!-slots!)+' 小时。调整排程能否补齐？若要改造，停机多久？':
          '这些空档能否固定给本地企业？请分开说明能接的规格、报价和交期。',
        expect:trial&&enough?'先拿到固定排期和验收标准。逐批记录'+s.process+'时间与返工情况。':'把可调配机时、改造投入和停机损失放在一起比较。',
        artifact:trial&&enough?'排期与验收约定':'分环节工时表',refs:refsAll
      }
    }
    if(role==='buyer'){
      if(purchase&&purchase.org.id===o.id)return {why:purchase.desc,topic:purchase.n==null?'核实首单':'核实复购',
        question:purchase.n==null?'这次通过验收后，有没有在本地下第一笔订单？方便核对采购单吗？':'下一笔采购在本地下了吗？合同和签收单上的交付时间分别是多少？',
        artifact:'采购与签收凭证',expect:'分开记录年意向和实际订单，再看交付能否保持。',refs:unique([purchase.expected.id,...(purchase.invoice?[purchase.invoice.id]:[]),...(follow?.refs??[])])}
      const f=row?.open.fact
      return {why:f?o.name+'目前可转 '+displayValue(f,s)+'。'+(row?.isVerified?'已有核对依据。':'这是口述意向，仍需订单佐证。'):(gap?.why??'先核实采购口径和交付要求。'),
        topic:'核对采购条件',question:gap?.question??'哪些订单能交给本地？请按交期、报价和采购准入说明条件。',
        expect:'取得采购依据后按企业分别更新，避免重复统计。',artifact:'采购与排产清单',refs:unique([...(row?.refs??[]),...(gap?.refs??[])])}
    }
    return {why:String(proof.at(-1)?.value??o.about??'已有合作线索，具体工艺尚待核实。'),topic:'技术合作',artifact:'技术验证方案',
      question:'可以先与本地企业联合'+s.process+'吗？需要哪些设备、样品和授权条件？',
      expect:'先验证技术是否匹配，再比较合作、技改和新建的成本。',refs}
  }
  for(const o of positions){
    if(!o||result.some(x=>x.o.id===o.id))continue
    const role:Role=o.kind==='园区'?'park':o.kind==='招商线索'?o===lead?'project':'partner':a.providers.includes(o)?'provider':'buyer'
    const data=brief(o,role)
    const person=o.person?.split(' · ')??[]
    const [who,position]=[person[0]||'联系人待核',person[1]||o.kind]
    const place=o.place||'所在地待核'
    const state=result.length===0?'先联系':role==='project'&&paused?'暂缓':result.length===1?'可并行':'备选'
    const text=state+' · '+o.name+'（'+place+'，'+(o.person||who)+'）'+data.topic+'。'+data.why+' '+data.question
    const evidence=String(a.usable.findLast(f=>f.org===o.id&&f.metric==='supply')?.value??o.about)
    result.push({o,role,...data,who,position,place,state,text,evidence,blocked:state==='暂缓'})
  }
  return result
}
