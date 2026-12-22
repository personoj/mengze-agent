import {corroboration} from './peer.ts'
import {num,currentFacts,expired} from './format.ts'
import type {Book,Action,OrderReview,Organization,Industry,Fact} from './types.ts'

export function summaryOf(t:OrderReview,org:Organization,s:Industry){
  const when=t.peak?'旺季':'常规期'
  if(t.quantity===0)return org.name+'本次核查尚无新增本地订单。'+t.note
  return org.name+'新一笔本地采购 '+num(t.quantity,3)+' '+s.unit+'。'+when+'大货约定 '+num(t.agreed)+' 天，签收用时 '+num(t.received)+' 天。'+t.note
}

export function orderProofs(b:Book,first:Action,invoice:Fact,org:Organization,s:Industry,day:string){
  const candidates=b.actions.filter(t=>t.repeatOf===first.id&&t.org===org.id&&t.sid===s.id&&t.status!=='withdrawn')
  const live=new Set(currentFacts(b.facts).filter(f=>f.trust==='verified'&&!expired(f,day)).map(f=>f.id))
  const checked=candidates.flatMap(t=>{
    const order=t.outcome?.transaction,f=t.outcome?.orderFact
    return order&&f&&t.status==='done'?[{t,order,f,live:live.has(f)}]:[]
  }).sort((x,y)=>x.order.day.localeCompare(y.order.day)||x.t.outcome!.at.localeCompare(y.t.outcome!.at))
  const pending=candidates.findLast(t=>t.status==='open'||t.status==='paused')
  const entries=checked.filter(x=>x.live)
  const positive=entries.filter(x=>x.order.quantity>0)
  const start=Number(invoice.value)
  const addition=+positive.reduce((n,x)=>n+x.order.quantity,0).toFixed(6)
  const count=positive.length+Number(start>0)
  const sum=+(start+addition).toFixed(6)
  const last=entries.at(-1)
  const latest=last?.order
  const gap=latest?.received!=null&&latest.agreed!=null?+(latest.received-latest.agreed).toFixed(2):null
  const none=latest?.quantity===0,slow=gap!=null&&gap>0
  const isPeak=!!latest?.peak&&!!latest.quantity
  const newBuyer=start===0&&count===1
  const stale=checked.length!==entries.length
  const stage=stale?'stale':!latest?'empty':none?'none':slow?'late':newBuyer?'new':!isPeak?'ordinary':'stayed'
  const amount=num(sum,3)+' '+s.unit,from=org.name
  const punctual=latest?.quantity?((isPeak?'旺季':'常规期')+'约定 '+num(latest.agreed)+' 天，实际 '+num(latest.received)+' 天。'):''
  const status=stage==='stale'?'重新核对后续凭证':stage==='none'?sum>0?'核实未复购原因':'核实未下单原因':stage==='late'?(isPeak?'追查旺季延误':'追查交付延误'):
    stage==='stayed'?'换一家企业核验交付':stage==='ordinary'?'复核旺季交期':stage==='new'?'跟踪首次复购':'核对复购与交付'
  const desc=stage==='stale'?'后续凭证已变更，核清后再判断。':!latest?'':
    (none?from+'本次没有新单。':from+'本次采购 '+num(latest.quantity,3)+' '+s.unit+'。'+punctual)+
    (count?(count===1?'目前只核到一笔，共 ':'已核 '+count+' 笔，共 ')+amount+'。':'尚未核到本地订单。')
  let next=stage==='stale'?'有凭证已更新或过期。先看来源和日期，避免把旧数量再次计入。':
    stage==='late'?'比约定晚了 '+num(gap)+' 天。请供方把等待排产、生产和运输的时间分开核对，再决定是否增加机时。':
    stage==='none'?/报价|价格|比价|成本|涨价/.test(latest?.note||'')?'先按同等规格、账期和运费比一次价，再查订单为何没留下。':
    /资质|准入|证书|条件不符/.test(latest?.note||'')?'请采购方列出还缺的准入文件，逐项核对供应商能否补齐。':'核查下一次采购时间、报价和供方准入，避免把采购间隔当成订单流失。':
    stage==='stayed'?'这家企业在旺季再次下单，供方也按期交付。下一步换一家采购方，查同样的服务能否复现。':
    stage==='ordinary'?'已核到复购，仍缺旺季签收凭证。先看高负荷下能否守住约定交期。':
    stage==='new'?'这笔订单是首轮核查后的第一笔采购。继续跟踪同一供方有没有复购。':''
  const refs=entries.map(x=>x.f)
  const pilot=b.actions.find(t=>t.id===first.followTrial)
  const provider=b.orgs.find(o=>o.id===pilot?.org)
  const peer=b.orgs.find(o=>o.id!==org.id&&o.sid===s.id&&pilot?.participants?.includes(o.id)&&pilot.outcome?.deliveries?.some(x=>x.org===o.id&&x.passed))
  const who=stage==='late'?provider??org:stage==='stayed'?peer??provider??org:org
  if(stage==='stayed'&&peer)next=org.name+'旺季复购，按时签收。再问同批试单的'+peer.name+'，看这次改善能否惠及第二家。'
  const ask=stage==='late'?from+'这笔订单约定 '+num(latest?.agreed)+' 天，实际用了 '+num(latest?.received)+' 天。请问等排产、生产和运输分别用了多久？能提供分段记录吗？':
    stage==='stayed'&&peer?'之前您也参加了'+s.service+'。后来向'+(provider?.name??'本地服务方')+'下过大货订单吗？约定和实际各几天？能核对脱敏采购单和签收记录吗？':
    stage==='stayed'?'还有哪家采购方在旺季重复下单？能核对采购单与签收台账吗？':
    stage==='none'?'这次还没有追加订单，主要影响因素是什么？可以对照同规格报价和准入资料吗？':
    '下一笔大货合同如何约定交付天数？旺季实际用了几天？'
  const task=stage==='late'?'核对'+who.name+'的延误环节':stage==='stayed'?'核实'+who.name+'的旺季订单':stage==='none'?status+' · '+who.name:status
  const investigate=stage==='late'||stage==='stayed'||stage==='none'
  const title=stage==='stale'?'核查记录有变化':stage==='late'?'复核延期的 '+num(gap)+' 天':stage==='stayed'?'换一家企业，还能如约吗？':stage==='none'?sum?'这一轮没有复购':'交样后仍未下单':stage==='ordinary'?'再看一次旺季交付':stage==='new'?'终于有了第一笔订单':'核对复购与交付'
  const label=stage==='late'?'核查延误环节':stage==='stayed'?'回访'+who.name:stage==='none'?'核实采购条件':stage==='stale'?'查看原始记录':'核对下一笔订单'
  const cross=stage==='stayed'&&peer&&last?.t.outcome?corroboration(b,peer,last.t.outcome.at,day):undefined
  if(cross)refs.push(cross.f.id)
  return {
    who,ask:cross?.instruction??ask,task:cross?.task??task,investigate,title:cross?.title??title,label:cross?.label??label,
    entries,checked,pending,count,positive,addition,sum,start,last,latest,gap,none,slow,stage,desc,
    status:cross?.status??status,next:cross?.detail??next,refs,isPeak,amount,punctual,stale,cross
  }
}
