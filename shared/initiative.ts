import {diagnose, type Assessment} from './analysis.ts'
import {prompts} from './story.ts'
import {num,pct} from './format.ts'
import type {ActionKind} from './types.ts'

export function initiative(a:Assessment){
  const d=diagnose(a)
  const {s,lead,pilot,park,blocked,waits,slow,provider,verdict}=a
  const probe=!a.bottleneck&&slow.length&&!pilot&&!a.impact?a.rows.find(r=>r.amount>0&&!waits.some(x=>x.org.id===r.org.id))?.org:undefined
  const constraint=blocked[0]
  const matching=constraint&&a.gaps.find(g=>g.metric===constraint.m&&g.org.id===park?.id)
  const power=constraint?.m==='power'
  const utility=power?'用电':'厂房'
  const unit=power?'kVA':'㎡'
  const meet=a.actions.find(t=>t.kind==='meet'&&t.org===lead?.id&&(t.status==='open'||t.status==='paused'))
  const investigation=matching&&a.actions.find(t=>t.kind==='verify'&&t.org===park?.id&&(t.status==='open'||t.status==='paused')&&
    (matching.refs.some(k=>t.refs.includes(k))||(power?/配电|供电|增容|用电|电力/:/厂房|场地|面积/).test(t.title)))
  const kind:ActionKind=pilot?'pilot':d.preferred??(matching?'verify':'monitor')
  const existing=kind==='meet'?meet:kind==='verify'?investigation:undefined
  const person=lead?.person.split(' · ')[0]
  const title=pilot?'跟进试单结果':d.preferred==='pilot'?'先做一次'+s.service:
    kind==='meet'?'约见'+(lead?.name||'项目方'):
    kind==='verify'?power?'先查电力何时能到位':'先查厂房何时能交付':
    d.preferred==='upgrade'?'评估'+s.solution:d.action
  const count=slow.length
  const scope=waits.length>count?'已核对 '+waits.length+' 家，'+count+' 家'+s.process+'超期。先查明差异。':count===1?'只有 1 家反映'+s.process+'慢，先看同一环节有多少家也受影响。':count?'目前有 '+count+' 家反映'+s.process+'慢，仍需交叉核对。':''
  const floor=d.operational==='投产留存'&&d.operating.n!=null?'到期项目投产率 '+pct(d.operating.n)+'，低于区内跟踪线 '+pct(a.rules.operating)+'。':d.operational==='存量盘活'&&d.occupancy.n!=null?'现有厂房使用率 '+pct(d.occupancy.n)+'。':
    d.diff!=null&&d.diff<0?'本地配套率降了 '+num(-d.diff)+' 个百分点。':d.growth!=null&&d.growth>0?'产值增长 '+pct(d.growth)+'，还要看本地能力有没有跟上。':''
  const salutation=probe?.person.split(' · ')[0]||''
  const question=probe?probe.id==='chi'&&s.process==='首检'&&salutation==='冉主管'?prompts[3]:probe.id==='lake'&&s.process==='入库'&&salutation==='谢主管'?prompts[4]:salutation+'您好，最近的订单一般等几天才能完成'+s.process+'？您希望几天内完成？':''
  const intro=(floor||scope)?floor+scope:d.sub
  const missing=Math.max(0,a.testBatches-count)
  const locked=a.pilot?.participants?.length
  const candidate=kind==='pilot'&&!pilot&&a.bottleneck&&!a.impact
  const note=pilot?pilot.owner+' · '+(locked?locked+' 批已安排，':'')+'目标是 '+num(pilot.target)+' 天内交付合格样品。':
    candidate?'请'+(provider?.name||'本地服务方')+'锁定机时，'+(missing?'先排 '+count+' 家，另有 '+missing+' 批待补。':'每家各试一单。')+'检验 '+num(a.target)+' 天内能否合格交付。':
    kind==='verify'&&constraint?.rest!=null?(lead?.name||'项目')+'还缺 '+num(-constraint.rest,3)+' '+unit+'。请'+(park?.name||'园区')+(power?'核清增容批复和兑现日期。':'核清可用面积、用途与交付日期。'):
    kind==='meet'&&lead?(lead.place?lead.place+' · ':'')+(person||lead.name)+'。见面先核订单能否兑现，再谈本地'+s.process+'和人员培训。':
    kind==='upgrade'&&a.capacityShortfall?'当前可排 '+num(a.maxBatches)+' 批，覆盖不了 '+num(a.testBatches)+' 批试单。先核对换线时间、技改报价与停机损失。':
    verdict==='hold'?a.line:'结合园区记录和企业原话，先查清问题出在哪个环节。'
  const button=pilot?(pilot.status==='paused'?'查看暂停原因':'记录试单结果'):
    kind==='pilot'?'发起'+s.service+'试单':kind==='upgrade'?'发起技改核查':
    kind==='meet'?existing?'查看约见安排':'安排约谈':
    kind==='verify'?existing?'跟进'+utility+'核查':'核实'+utility+'条件':'发起调查'
  return {kind,existing,meet,investigation,matching,title,note,button,probe,question,intro,missing,candidate}
}
