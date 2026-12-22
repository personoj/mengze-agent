import type {Desk} from '../store.tsx'
import type {Assessment}from'../../shared/analysis.ts'
import type {Inquiry}from'../../shared/types.ts'
import {taskDraft}from'../../shared/plans.ts'
import {num,unique}from'../../shared/format.ts'

/** Never imply that a customer has already consented. Attach a request for
 * written confirmation to the same project with its actual supporting facts. */
export function checkRestriction(d:Pick<Desk,'show'|'b'>,a:Assessment,q:Inquiry,row:Assessment['rows'][number],additional:number,amount:number,percentage:string){
 const org=row.org,u=a.s.unit,locked=row.bound.n??0
 const title='核实'+org.name+'的指定采购限制'
 const old=a.actions.findLast(t=>t.inquiry===q.id&&t.org===org.id&&t.title===title&&['open','paused'].includes(t.status))
 const base=taskDraft(d.b,a,'verify',q)
 const fields={...base,title,org:org.id,refs:unique([...row.refs,...a.capacity.refs,...a.gate.refs]),
   note:org.name+'的 '+num(locked,3)+' '+u+' 订单由客户指定。请核清限制到期时间、替换供应商流程和书面许可，能否先放开 '+num(additional,3)+' '+u+'？若能转回本地，全年可转量将达到 '+num(amount,3)+' '+u+'，覆盖率试算为 '+percentage+'。请保留现有记录，等拿到凭证后再更新。'}
 return {old,show:()=>{
   if(old){d.show({type:'task',id:old.id});return}
   if(!Number.isFinite(additional)||additional<=0||additional>locked||amount>(row.gross.n??0))return
   d.show({type:'newTask',fields})
 }}
}
