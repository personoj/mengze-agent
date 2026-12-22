import type {Book,Organization} from './types.ts'
import {currentFacts,expired} from './format.ts'

/** A second buyer's account changes the investigation, never the first buyer's
 * receipts. An affirmative answer still needs its own purchase document. */
export function corroboration(b:Book,peer:Organization,since:string,day:string){
  const f=currentFacts(b.facts).findLast(r=>r.org===peer.id&&r.sid===peer.sid&&r.metric==='bulk'&&
    r.createdAt>=since&&r.trust!=='inferred'&&!expired(r,day))
  if(!f)return
  const words=String(f.value)
  const source=peer.name
  const proof=b.actions.findLast(t=>t.sid===peer.sid&&t.org===peer.id&&t.kind==='verify'&&t.refs.includes(f.id)&&t.status!=='withdrawn')
  const entry=proof?.outcome
  const noOrder=/还没下|没下[单过]|暂没|暂未|没有下|没给.*下|没买|还没订|没有订|未下[单过]|尚未下|还没[有]?订|还没[有]?采|没[有]?下大货/.test(words)
  const paperwork=/资料|清单|报告|检测|准入|审核|审供应商|资格|资质|证书|入围|审厂/.test(words)
  const price=/报价|比价|价格|价钱|贵|费用|成本|运费|账期/.test(words)
  const placed=!noOrder&&/已经下|下过|下了|已下单|已采购|买了|订了|下过单|签收了|收到了大货|下单了/.test(words)
  const group=placed?'receipt':paperwork?'entry':price?'cost':'reason'
  const topic=group==='receipt'?'采购凭证':group==='entry'?'准入材料':group==='cost'?'报价条件':'采购去向'
  const task='核对'+source+'的'+topic
  const key=group==='entry'?'交样后，还要过准入关':group==='cost'?'订单还要过价格关':group==='receipt'?'企业说下单了，凭证呢？':'第二家的订单呢？'
  const instruction=group==='entry'?'请采购方带来客户准入清单，让供方逐项对照检测材料。先核缺什么、谁来补，再问能否进采购名录。':
    group==='cost'?'请双方提供同规格、同账期、含运费的报价，逐项找出差额。':
    group==='receipt'?'请单独核对这家企业的采购单号、合同数量和大货签收记录。口述数量暂不计入。':
    '先向采购方核对是否已经下单，再把交期、报价、供方准入和采购时间分开询问。'
  const closed=!!entry
  return {f,peer,source,proof,closed,topic,group,placed,noOrder,words,task,
    status:closed?'跟踪'+source+'的后续采购':task,
    title:closed?'下一步，看采购凭证':key,
    label:closed?'看核查结果':proof?'跟进核查':group==='entry'?'安排准入核查':group==='cost'?'安排报价核查':'安排凭证核查',
    detail:closed?'核查已有反馈。请用后续采购凭证判断是否真正下单，继续单独跟踪这家企业。':instruction,
    instruction:source+'反馈“'+words.slice(0,156)+'”。'+instruction
  }
}
