import { num } from '../../shared/format.ts'
import { goals,focusGoal } from '../../shared/planning.ts'
import type { Agent,Book,Evidence,Frame,Minute,Thread,ToolCall } from './types.ts'
import type { Order } from './evidence.ts'

type Brief={
  b:Book, t:Thread, x:Order, frame:Frame, lead:Agent, strategy:boolean, continuation:boolean,
  project:boolean, entry?:Evidence, stopped:boolean
}
const tidy=(s:string,n=66)=>s.replace(/\*\*/g,'').replace(/\n+/g,' ').slice(0,n)
const end=(s:string)=>s.replace(/[，。；、 ]*$/,'')
const shorten=(s:string)=>end(tidy(s.split(/[。\n]/)[0],45))

export function agendaFor({b,t,x,frame,lead,strategy,continuation,project}:Brief){
 const {a}=x
 const query=frame.query
 const same=frame.sid===t.memo.sid&&continuation&&!!t.memo.topic
 const localGoal=strategy||!!(same&&t.memo.localGoal)
 const owner:Agent=localGoal?'观澜':same&&t.memo.owner?t.memo.owner:lead
 const sector=a.s.name,org=b.orgs.find(o=>o.id===frame.org)?.name
 const q:Record<Frame['intent'],string>={
   '一般问答':tidy(query,18),
   '资料检索':(org??sector)+' · 资料核查','联系人':(org??sector)+' · 企业对接',
   '回访准备':(org??sector)+' · 企业回访','更新资料':frame.countywide?'地方产业资料更新':(org??sector)+' · 资料更新',
   '项目评估':(a.lead?.name??sector)+' · 项目研判',
   '区域联系':(frame.geo?.targets?.slice(0,2).join('与')||b.area)+' · 区域联系',
   '园区配套':(a.lead?.name??sector)+' · 园区承载条件',
   '规划研究':b.area+' · 发展目标与规划',
   '产业研判':/共生|集群/.test(query)?b.area+' · 园区共生模式':/三个产业|全县.{0,5}产业/.test(query)?b.area+' · 产业优先顺序':sector+' · 发展重点'
 }
 const topic=localGoal&&project?sector+' · 本地配套与新线招引':same?t.memo.topic!:q[frame.intent]
 return {owner,topic,localGoal}
}

function orderConclusion(x:Order,trial:boolean,local:boolean){
 const {a,assigned,remaining,pool,unknown,delta}=x
 const u=a.s.unit,qty=(n?:number|null)=>num(n)+' '+u
 if(x.conflict)return '分配量与原订单池不符，先核对买方、批次和年度，暂不扣量。'
 if(a.threshold==null)return '缺少项目方的约谈条件，先核实设计产能和最低订单覆盖率。'
 const relation=delta===0?'达到':delta<0?'低于':'超过'
 const compare=relation+qty(a.threshold)+'的约谈线'
 const contributors=x.rows.filter(row=>row.confirmed&&row.value).map(row=>row.org.name).join('、')
 const origin=unknown&&contributors&&contributors.length<=11?contributors+'已核 ':'已核 '
 const facts=assigned?(trial?'假设分流 ':'买方确认分配 ')+qty(assigned)+'，'+num(pool)+' 降至 '+qty(remaining)+'，'+compare:
   (x.verified<pool?'含意向共 ':origin)+qty(remaining)+'，'+compare
 const judge=a.blocked.length?'先补园区承载缺口':a.unclear?'先核实承载余量':x.clearance?'可以初谈，签约前另核订单':unknown?'先核实'+unknown.org.name+'全年可转量':'暂缓新线'
 const follow=assigned&&local?(x.allocation?.accepted?'，跟踪本地复购':'，跟进本地交付'):''
 return facts+'。'+judge+follow+'。'
}

/** Capture only claims earned by completed tools at this point in the thread.
 * Later receipts can change the next record without rewriting the old one. */
export function minuteFor(source:Brief,who:Agent,calls:ToolCall[],text:string,part?:string):Minute{
 const {b,t,x,frame,entry,stopped,project}=source
 const {owner,topic,localGoal}=agendaFor(source)
 const {a}=x
 const tools=calls.filter(v=>!v.error)
 const has=(kind:ToolCall['type'])=>tools.some(c=>c.type===kind)
 const trial=!!frame.trial||frame.allocated!=null||!!entry?.simulation
 const previous=t.turns.findLast(m=>m.minute?.sid===frame.sid&&m.minute.order&&!m.minute.trial&&m.stage==='complete')?.minute?.order
 const order={remaining:x.remaining,gate:a.threshold??undefined,assigned:x.assigned,clearance:x.clearance}
 const changed=!!previous&&previous.clearance!==x.clearance
 const u=a.s.unit,qty=(n?:number|null)=>num(n)+' '+u
 const company=b.orgs.find(o=>o.id===entry?.org)?.name??''
 const common={sid:frame.sid,topic,owner,trial,evidence:entry?[entry.id]:undefined}
 const goal=goals[focusGoal(b)]
 const archive=has('地方档案')
 const total=orderConclusion(x,trial,false)
 const local=orderConclusion(x,trial,true)
 if(who==='衡策'&&has('订单测算')){
   const output=(trial?'仅作试算。':'')+total
   return {...common,part:changed&&!trial?'改判':trial?'试算':previous?'复算':'测算',
     output,live:'衡策正对照项目方的约谈条件，复核可争取的订单。',verdict:total,order,
     label:trial?'情景试算':changed?'判断更新':x.unknown?'待补证':'项目判断'}
 }
 if(who==='知微'){
   const amount=entry?.value==null?'':qty(entry.value)
   const product=entry?.kind==='期间数量'?entry.scope+' '+amount+' 单列，不折算成年量。':
    entry?.kind==='年度可转'?company+'全年可转意向 '+amount+'，尚需采购凭证。':
    entry?.kind==='外协总量'?amount+' 为外协总量，不能全部计入。':
    entry?.kind==='供应意向'?entry.scope+'，'+amount+' 不从新线中扣减。':
    entry?.kind==='买方分配'||entry?.kind==='交付回执'?x.conflict?'分配量超出订单池，暂不扣减。':'买方确认同批分配 '+amount+'，'+(entry.accepted?'已收到交付依据。':'实际交付待核。'):
    entry?.kind==='打样结果'?(entry.days!=null?'试样用时 '+num(entry.days)+' 天。':'')+entry.scope+'。':
    entry?.kind==='待核口径'?amount+' '+entry.scope+'。':
    stopped?'暂停回访，改查已有材料。':shorten(text)||tools[0]?.summary||'核实材料来源'
   const needs=entry?.kind==='期间数量'||entry?.kind==='待核口径'||entry?.kind==='外协总量'
   const verdict=needs?(stopped?'暂停回访。':'')+product+(x.unknown?'待核'+x.unknown.org.name+'的全年可转量。':''):
     entry?.kind==='供应意向'||entry?.kind==='打样结果'?product+(project?'新线仍可争取 '+qty(x.remaining)+'。':''):
     entry?product:stopped?product:project&&x.unknown?total:undefined
   return {...common,part:entry?needs?'核口径':entry.buyerConfirmed?'核分配':entry.kind==='年度可转'?'核年量':'核回执':part||'查证',
     live:entry?'知微在核对新材料的统计口径和适用范围。':'知微在比对走访原话与现有台账。',
     output:product,verdict,label:needs||x.unknown&&!entry?'待补证':entry?'新依据':undefined}
 }
 if(who==='观澜'&&(entry||part==='复核交付')){
   const allocation=entry?.kind==='买方分配'||entry?.kind==='交付回执'
   const timely=entry?.days!=null&&a.targetAvg!=null&&entry.days<=a.targetAvg
   const output=allocation?x.conflict?'核对分配口径后再判断本地配套。':entry.accepted?'已有一次交付凭证，继续核实复购。':'分配已确认，验收、付款和复购仍待跟踪。':
      entry?.days!=null?'交期 '+num(entry.days)+' 天，'+(timely?'达到时间目标':'需再对照目标')+'。'+(entry.passed?'继续核对批量采购。':'质量验收仍待核实。'):
      shorten(text)||tools[0]?.summary||'核实持续采购'
   const verdict=allocation&&project?local:entry?.kind==='供应意向'?entry.scope+'，'+qty(entry.value)+' 不扣减。'+(project?'新线仍可争取 '+qty(x.remaining)+'。':'')+'先核实批量交付条件。':
     entry?.kind==='打样结果'?output+(project?'新线可争取量不变。':''):project?total:output
   return {...common,part:allocation?'看交付':'复核',output,
     live:'观澜正核对本地企业拿到的是意向、正式分配，还是实际交付。',verdict,
     label:allocation?(changed?'判断更新':'共同判断'):'本地配套'}
 }
 if(who==='观澜'&&localGoal&&has('产业排序')){
   const output=goal.label+'。'+(a.slow.length?a.slow.length+' 家企业'+a.s.process+'偏慢，先比较新增产线和现有设备。':'核对本地企业的持续接单条件。')
   return {...common,part:'定目标',output,verdict:output,label:'本次目标',live:'观澜正对照地方规划和多家企业反馈，确定本次研判目标。'}
 }
 const label=has('流空间')?'比城市':has('承载条件')?'核承载':has('共生研判')?'看共生':archive?'查证':has('规划依据')?'读规划':'研判'
 const output=shorten(text)||tools[0]?.summary||'梳理本次委托'
 return {...common,part:part||label,live:who+'正在'+(tools[0]?.title??'整理材料')+'。',output,
   verdict:trial||t.members.length>1?output:undefined,label:trial?'情景试算':'阶段判断'}
}
