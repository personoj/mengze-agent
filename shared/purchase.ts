import {orderProofs} from './orders.ts'
import type {Action,Book,Fact,Industry,Organization} from './types.ts'
import {currentFacts,expired,num} from './format.ts'

type Entry={org:Organization,open:{n?:number,fact?:Fact},missing:boolean}
export function followUp(b:Book,s:Industry,trial:Action|undefined,rows:Entry[],day:string){
  if(!trial?.participants?.length)return
  const choices=rows.filter(r=>!r.missing&&trial.participants?.includes(r.org.id)&&r.open.fact&&r.open.n!=null&&r.open.n>0)
  // Start with an enterprise whose interview prompted this trial.
  const follow=b.actions.findLast(a=>a.followTrial===trial.id&&a.status!=='withdrawn')
  const row=follow?rows.find(r=>r.org.id===follow.org):choices.find(r=>r.open.fact?.interview)??choices.find(r=>r.open.fact?.trust==='reported')??choices[0]
  if(!row)return
  const original=follow?b.facts.find(f=>follow.refs.includes(f.id)&&f.metric==='open'&&f.org===row.org.id):undefined
  const expected=original??row.open.fact
  if(!expected||typeof expected.value!=='number')return
  const org=row.org
  // An invoice for a single order is never added to annual transferable demand.
  const id=follow?.outcome?.purchaseFact
  const revisions=new Set<string>(id?[id]:[])
  const series=id?b.facts.filter(f=>f.org===org.id&&f.metric==='landed'):[]
  // Let explicit corrections to this particular voucher follow it forward.
  for(const f of series)if(!b.actions.some(t=>t.id!==follow?.id&&t.outcome?.purchaseFact===f.id)&&f.replaces.some(k=>revisions.has(k)))revisions.add(f.id)
  const candidates=currentFacts(series).filter(f=>!expired(f,day)&&f.trust!=='inferred')
  const disputed=candidates.some(f=>revisions.has(f.id))&&new Set(candidates.map(f=>f.value)).size>1
  const invoice=disputed?undefined:candidates.findLast(f=>revisions.has(f.id)&&f.trust==='verified')
  const n=typeof invoice?.value==='number'?invoice.value:undefined
  const pending=follow?.status==='open'||follow?.status==='paused'
  const stale=!!id&&n==null
  const orders=follow&&invoice?orderProofs(b,follow,invoice,org,s,day):undefined
  const hasHistory=orders&&orders.stage!=='empty'
  const status=hasHistory?orders.status:disputed?'凭证口径冲突':stale?'重新核对采购记录':n===0?'核查未转单原因':n!=null?'跟踪复购与旺季交付':follow?.status==='paused'?'核查已暂停':pending?'核对首笔采购凭证':'跟踪首笔本地采购'
  const amount=num(expected.value)+' '+s.unit
  const desc=hasHistory?orders.desc+orders.next:disputed?'采购记录出现不同数量，先核对凭证再判断。':stale?'原凭证已过期或被更新。先核实首笔采购量。':
    n===0?org.name+'暂未转单。请核对报价、质量认证和采购周期。':
    n!=null?org.name+'首笔本地采购 '+num(n)+' '+s.unit+'。继续观察重复下单与旺季交期。':
    org.name+'档案里的 '+amount+'是年可转量。还要核对采购单，才能确认有多少留在本地。'
  return {follow,org,n,orders,invoice,expected,amount,disputed,stale,pending,status,desc}
}
