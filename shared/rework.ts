import type {Action,Industry,Organization} from './types.ts'
import {num} from './format.ts'

/** A return ticket is a reported symptom, not proof of an equipment fault. */
export function returnCheck(result:Action|undefined,s:Industry,orgs:Organization[],goal:number|undefined,provider:Organization|undefined,slots:number|null,waiting:string[]){
  const record=result?.outcome
  if(!result||goal==null||!record?.deliveries?.length)return
  const rejects=record.deliveries.filter(r=>!r.passed)
  const late=record.deliveries.filter(r=>r.days>goal)
  const issue=rejects[0]??late[0]
  if(!issue)return
  const buyer=orgs.find(o=>o.id===issue.org)
  const shop=orgs.find(o=>o.id===result.org)??provider
  if(!buyer||!shop)return
  const symptom=issue.note?.trim().replace(/[。！.]+$/,'')
  const task=rejects.length?(
    /封口|封边|热封|漏气|起皱|渗漏/.test(symptom)?['封口','对照同批留样与退回样袋，按双方约定的封口标准重新验收','封口复验']:
    /色差|套印|偏色|版面|图案|印刷|颜色/.test(symptom)?['印样','用签样稿和实物核对印刷差异，双方留存同一份验收样','印样复核']:
    /资质|准入|合规|报告|证书|认证|证明/.test(symptom)?['准入材料','请采购方列出缺少的文件，逐份核实适用范围与有效期','复核准入文件']:
    /尺寸|公差|精度|规格/.test(symptom)?['规格','对照样稿和双方确认的规格表，重测有争议的项目','规格复验']:
    /材料|厚度|材质/.test(symptom)?['用料','对照本批用料与采购规格，查对应的批次记录','核对本批用料']:
    ['退回样品','先比对退回样品与验收标准，记录首个不合格项','查明退回原因']
  ):(
    /排队|排期|插单|换版|换线|排单/.test(symptom)?['排期','对照约定时段、实际开工和交付时间，分开记录等待和加工用时','核实排期']:
    /物流|运送|运输|送达/.test(symptom)?['交接时间','比对出厂交接、发运和签收时间，确认延误发生在哪一段','核对交接记录']:
    ['交付','按材料齐备、开工、完工和验收四个时间点查超期原因','核对交付环节']
  )
  const [subject,review,verb]=task
  const within=result.plannedCost==null||record.cost==null||record.cost<=result.plannedCost
  const retry=rejects.length===1&&late.length===0&&within&&subject!=='准入材料'&&subject!=='退回样品'&&s.name==='食品包装'&&!!slots&&slots>=1&&provider?.id===shop.id&&waiting.includes(buyer.id)
  const info=symptom||(!issue.passed?'本批样品未通过验收':'交付比目标晚 '+num(issue.days-goal)+' 天')
  const quote=info.length>36?info.slice(0,35)+'…':info
  const plain=rejects.length?'未通过':'超期'
  const providerName=shop.name
  const title=retry?'只复验'+buyer.name+'这一批':rejects.length?(late.length?'验收未通过，还要查排队':'查明未通过原因，再评估技改'):'核清超期环节，再查排队'
  const focus=buyer.name+'回单记载“'+quote+'”。'
  const other=late.length&&rejects.length?'另核 '+late.length+' 批超期与排队的关系。':''
  const next=retry?'请'+providerName+'和'+buyer.name+'核对返工前后的'+subject+'，仍按 '+num(goal)+' 天交样验收。'+(record.deliveries.length>1?'其余批次保留原结果。':''):
    '请'+providerName+'与'+buyer.name+review+'。'+other
  const titleForTask=retry?buyer.name+' · '+verb:buyer.name+' · '+verb+'（'+plain+'）'
  const details=focus+'请'+providerName+'与'+buyer.name+'一起'+review+'。'+other+(!within?'复核超支与返工支出。':'')+
    (retry?'先复验这一批，记录重新交付用时和双方验收意见。':'核实前暂停扩大试单。')
  return {buyer,shop,subject,verb,issue,focus,next,title,details,retry,titleForTask,quote,plain,trial:result.id}
}
