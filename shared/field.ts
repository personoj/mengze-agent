/**
 * The county method describes a direction of inquiry. Industry evidence changes
 * what to ask and whom to visit, but does not enter the county classification.
 */
import type {Assessment} from './analysis.ts'
import {diagnose} from './analysis.ts'
import type {Archetype,classify} from './study.ts'
import {num,pct,unique} from './format.ts'

export const stages=['引力','转化','积累'] as const
export type Stage=typeof stages[number]
type Study=ReturnType<typeof classify>
export type Check={
  subject:string
  question:string
  rival:string
  evidence:string
  org?:string
  refs:string[]
  existing?:string
  purchase?:boolean
}
const primary:Record<Archetype,Stage>={'共生型':'转化','依附型':'积累','过流型':'转化','衰退型':'引力','待定':'引力'}
export const stageLine:Record<Stage,string>={'引力':'资源为何来','转化':'项目能否投产','积累':'能力能否留下'}

function hypothesis(a:Assessment,d:Study):Record<Stage,Check>{
  const {line,process,name,service}=a.s
  const base={evidence:'',refs:[]}
  const first:Check={...base,subject:'订单和人才基础',question:`本地哪些客户和技术工人，能吸引${line}落地？`,rival:'意向订单也可能已经指定供应商。要分清有需求和能转单。'}
  const middle:Check={...base,subject:'建设和投产节点',question:`${line}签约后，厂房、设备和人员哪一项最晚到位？`,rival:'用地到位不一定能开工。请交叉核对接电、进场、试产时间。'}
  const end:Check={...base,subject:'本地配套和技能留用',question:`${process}需求能由本地企业长期承接吗？下一单还会留在这里吗？`,rival:'采购意向可能只来自一两家大客户，还要问其他企业是否也能受益。'}
  const defaults={引力:first,转化:middle,积累:end}
  if(d.kind==='待定'){
    const missing=d.factor==='ability'?'期初和期末的地区生产总值':d.factor==='flow'?'同口径的人口净流均值':'期初和期末的规上企业数'
    defaults.引力={...base,subject:'县域统计口径',question:'先补齐'+missing+'，能找到原始统计出处吗？',rival:d.notes.alternative}
  }else if(d.kind==='共生型'){
    defaults.转化={...base,subject:'扩产容量与升级',question:`${line}投产后，厂房、电力和技术服务哪一项会先用满？`,rival:d.notes.alternative}
    defaults.积累={...base,subject:'升级收益去向',question:`${service}能让多少家中小企业也接上新订单？`,rival:'总量上升可能集中在龙头企业。对照供应商名录和分户采购记录。'}
  }else if(d.kind==='依附型'){
    defaults.积累={...base,subject:'本地配套缺口',question:`${name}订单送往外地，是客户指定，还是本地${process}跟不上？`,rival:d.notes.alternative}
  }else if(d.kind==='过流型'){
    defaults.转化={...base,subject:'已签项目的投产与流失',question:`再引${line}之前，已签项目有多少真正开工？哪些停在了签约之后？`,rival:d.notes.alternative}
    defaults.引力={...base,subject:'流入人口的就业去向',question:'流入的人里，有多少在本地企业上班？',rival:'通勤和居住也会带来人口增长。核对劳动合同、社保与园区用工。'}
  }else{
    defaults.引力={...base,subject:'老企业订单与存量盘活',question:`哪家${name}老厂还有订单？闲着的厂房或设备能不能先用起来？`,rival:d.notes.alternative}
    defaults.转化={...base,subject:'存量空间再利用',question:`让闲置厂房接住${line}，改造成本会超过新建吗？`,rival:'闲置空间可能分散或荷载不足。实地核对连续面积、消防和改造条件。'}
  }
  return defaults
}

export function investigation(a:Assessment,d:Study=a.study,field=true){
  const checks=hypothesis(a,d)
  let focus=primary[d.kind]
  const macro=focus
  if(!field)return {focus,macro,checks}
  const diag=diagnose(a)
  const {s,slow,pilot,result,purchase:p,impact:i}=a
  const project=a.lead?.name||s.line
  const blocker=a.blocked[0]
  const issue=a.gaps.find(g=>['open','gross','bound'].includes(g.metric)&&g.weight>=70)
  const proposal=a.rows.find(r=>r.open.fact?.interview&&!r.missing)??a.rows.find(r=>r.open.fact?.trust==='reported'&&!r.missing)
  if(issue){
    checks.引力={subject:issue.org.name+'的可转单量',question:issue.question,rival:'询问客户指定、长期协议和采购权限。仅有年外协总量时，不能把它当成承诺。',evidence:issue.why,org:issue.org.id,refs:issue.refs}
  }else if(a.load!=null){
    checks.引力={subject:project+'的订单基础',question:`${project}愿意按可核实的订单量分期投产吗？`,rival:'意向可能按全年报，交付却集中在旺季。要对照采购和排产时间。',evidence:`订单覆盖率 ${pct(a.load)}${a.rate==null?'':' · 约谈线 '+pct(a.rate)}`,org:a.lead?.id,refs:a.relevant}
  }
  if(blocker){
    const metric=blocker.m==='power'?'电力':'厂房'
    const u=blocker.m==='power'?' kVA':' ㎡'
    const short=num(-blocker.rest!)+u
    const extra=blocker.m==='power'?'增容':'改造'
    checks.转化={subject:project+'的'+metric+'缺口',question:`${metric}还差 ${short}，能不能分期投产，等${extra}完成再扩？`,rival:`预留资源可能已有去向。请核实园区兑现日、项目最低启动需求和${extra}时间表。`,evidence:`${a.park?.name||'园区'}可用 ${num(blocker.available.n)}${u} · 项目需要 ${num(blocker.need)}${u}`,org:a.park?.id,refs:blocker.refs}
    focus='转化'
  }else if(diag.operational==='投产留存'){
    checks.转化={...checks.转化,subject:'到期项目的投产进度',question:'哪几个到期项目还没投产？卡在进场、用工还是试产？',rival:'先核实项目延期与已经退出的区别，核对园区施工和试产记录。',evidence:'到期项目投产率 '+pct(diag.operating.n),org:a.park?.id,refs:diag.operating.refs}
    focus='转化'
  }else if(diag.operational==='存量盘活'){
    checks.引力={subject:'闲置场地与存量订单',question:'哪些老厂有订单、有改造意愿，却缺一处合适的场地？',rival:'也可能是正常停产检修或统计口径变化。对照厂房合同和用工记录。',evidence:`产业产值变动 ${pct(diag.growth)} · 厂房使用率 ${pct(diag.occupancy.n)}`,org:a.park?.id,refs:[...diag.occupancy.refs,...diag.before.refs,...diag.after.refs]}
    focus='引力'
  }else if(diag.operational==='本地配套'||a.bottleneck)focus='积累'
  const sharedRefs=unique([...slow.flatMap(w=>w.refs),...a.slots.refs,...a.batchHours.refs,...(proposal?.refs??[])])
  if(!!issue&&!pilot&&!i){
    checks.积累={...checks.引力,question:issue.question,rival:'要把客户指定和本地能力分开核对。即使本地交期缩短，也未必能拿到指定订单。'}
    if(!blocker&&d.kind==='依附型')focus='积累'
  }else if(a.bottleneck){
    const chosen=proposal&&proposal.amount>0?proposal:undefined
    const amount=chosen?num(chosen.amount)+' '+s.unit:''
    const lock=chosen?.bound.n
    const well=chosen&&slow.some(w=>w.org.id===chosen.org.id)
    checks.积累={subject:'交期对本地采购的影响',
      question:well?`${s.process}缩到 ${num(a.target)} 天，${chosen.org.name}${chosen.open.fact?.correction?'校订后的':'说的'} ${amount} 里有多少能真下单？`:`若能在 ${num(a.target)} 天内完成${s.process}，有几家企业愿意把订单留下？`,
      rival:lock&&well?`另有 ${num(lock)} ${s.unit}已由客户指定。对可转部分，还要核实报价和供应商准入。`:'交期以外，单价、认证和起订量也会影响采购。请逐家核对。',
      evidence:`${slow.length} 家企业 · ${s.process}平均 ${num(a.waitAvg)} 天`,org:well?chosen.org.id:a.provider?.id,refs:sharedRefs}
  }
  if(pilot){
    checks.积累={subject:pilot.title,question:`试单能逐批在 ${num(pilot.target)} 天内通过验收吗？`,rival:'平均交期可能掩盖迟交。逐批记录材料到齐、排队、交付与返工时间。',evidence:pilot.status==='paused'?'试单已暂停':'试单中 · '+(pilot.plannedSamples??pilot.participants?.length??1)+' 批',refs:pilot.refs,org:pilot.org,existing:pilot.id}
    focus='积累'
  }else if(i&&result?.outcome){
    focus='积累'
    const out=result.outcome
    const evidence=`${num(out.count)} 批 · 平均 ${num(out.days)} 天 · 验收通过 ${num(out.pass)} 批`
    let subject='旺季交付与复购'
    let question=`旺季再试一轮，能稳定在 ${num(i.goal)} 天内交付合格样品吗？`
    let rival='可能是淡季空档带来的改善。要对照旺季订单和服务商报价。'
    if(!i.quality){
      subject='验收未通过的原因'
      question='哪些批次没有通过验收？返工究竟耽误了多久？'
      rival='交期长也可能来自质量返工。核对送检、退回和重新交付记录。'
    }else if(!i.met){
      subject=s.process+'延误环节'
      question='超期的批次，是在等机器、等材料还是等检验？'
      rival='先排除临时插单和客户改稿，再按工时判断是否需要改设备。'
    }else if(!i.withinBudget){
      subject='试点成本'
      question='多花的钱用在了哪里？常规报价还能维持这个交期吗？'
      rival='样品合格可能依赖临时加班与补贴。拆开耗材、换版和返工费用。'
    }else if(!i.enough){
      subject='连续合格批次'
      question=`还差 ${num(i.samples-i.accepted)} 批，换一批客户还能按期通过吗？`
      rival='样本集中在熟客时容易高估交付能力。要按同一服务方和目标继续验证。'
    }
    checks.积累={subject,question,rival,evidence,org:result.org,refs:result.refs}
    if(p){
      const q=p.stale?'首单凭证已经变化。哪一张能确认实际本地采购量？':p.n===0?'样品合格却没下单，挡在报价、资质还是账期？':p.n!=null?`首单 ${num(p.n)} ${s.unit} 后，${p.org.name}还会复购吗？旺季能按期交货吗？`:`${p.org.name}档案里的 ${p.amount}，现在有多少写进了本地采购单？`
      const rival=p.stale?'先核对原件、采购方和订单日期，解决冲突或有效期问题。':p.n===0?'也可能还没到采购周期。先对照报价单、准入文件和下一次采购日期。':p.n!=null?'首单可能是一次性试用。按月核对后续采购单与交付天数，暂不外推全年。':'试单只证明交付，年意向还需采购凭证验证。核对本地供货方和下单量。'
      const orders=p.orders,later=orders&&orders.stage!=='empty'
      checks.积累={subject:p.status,question:later?orders.ask:q,rival:later?orders.next:rival,evidence:later?orders.count+' 笔采购 · 累计 '+orders.amount:evidence,org:later?orders.who.id:p.org.id,purchase:true,existing:orders?.pending?.id??(p.pending?p.follow?.id:undefined),refs:unique([p.expected.id,...(p.invoice?[p.invoice.id]:[]),...(orders?.refs??[]),...result.refs])}
    }
  }
  if(d.kind==='待定')checks.引力=hypothesis(a,d).引力
  if(d.kind==='待定'&&!i&&!pilot&&!blocker&&!a.bottleneck)focus='引力'
  return {focus,macro,checks}
}
