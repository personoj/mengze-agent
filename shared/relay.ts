import {chronicle,preferredCase,type Chapter} from './memory.ts'
import {purchaseDraft,exceptionDraft,taskDraft} from './plans.ts'
import {id,mmdd,num,plus,today,unique} from './format.ts'
import type {Action,Book,Id} from './types.ts'
import type {ActionDraft} from './schema.ts'

export type Memento=Pick<Chapter,'id'|'kind'|'at'|'tab'|'value'|'heading'|'text'|'actor'|'refs'>&{factId?:Id}
export interface Transfer{
  id:Id
  at:string
  from:string
  to:string
  sid:Id
  inquiry?:Id
  action:Id
  task:string
  due:string
  note:string
  items:Memento[]
}
const snapshot=({id,at,kind,tab,value,heading,text,actor,refs,fact}:Chapter):Memento=>({id,kind,at,tab,value,heading,text,actor,refs:[...refs],factId:fact?.id})
export function unwrap(b:Book,cut:Memento):Chapter{
  const q=b.inquiries.find(t=>t.versions.some(v=>v.id===cut.id))
  const at=q?.versions.findIndex(v=>v.id===cut.id)
  return {...cut,fact:b.facts.find(f=>f.id===cut.factId),interview:b.interviews.find(i=>i.id===cut.id),
    action:b.actions.find(t=>t.id===cut.id),version:at!=null?q?.versions[at]:undefined,
    previous:at!=null&&at>0?q?.versions[at-1]:undefined}
}
export function transferOffer(b:Book,sid:string,inquiry?:string){
  const q=preferredCase(b,sid,inquiry)
  const {a,d,story,heads}=chronicle(b,sid,q)
  const p=a.purchase,o=p?.orders,cross=o?.cross
  const first=story.find(t=>t.kind==='call'&&t.fact?.metric==='open')??story.find(t=>t.kind==='call')
  const last=story.findLast(t=>t.kind==='call')
  const sample=story.findLast(t=>t.kind==='pilot'&&t.action?.outcome)
  const recent=story.findLast(t=>t.kind==='consignment'||t.kind==='invoice')
  // Snapshot captions, times and references only. Audio stays with its confirmed
  // source. The packet must never mutate when later feedback changes the plan.
  const picks=[first,sample,cross?last:recent,recent,story.findLast(t=>t.kind==='change'),story[0],story.at(-1)]
  const items=unique(picks.filter((x):x is Chapter=>!!x).map(x=>x.id)).slice(0,3).map(k=>snapshot(story.find(z=>z.id===k)!))
  const candidate=!p?.stale&&!o?.stale&&!cross?.closed?purchaseDraft(b,a,q):undefined
  const eligible=(t:Action)=>t.status==='open'||t.status==='paused'
  const current=cross?.proof&&eligible(cross.proof)?cross.proof:o?.pending??(p?.pending?p.follow:undefined)??a.pilot??
   (candidate?a.actions.find(t=>t.title===candidate.title&&eligible(t)):undefined)??(heads?.owner===b.owner&&heads.kind!=='meet'?heads:undefined)
  const unfinished=current?.owner===b.owner&&eligible(current)?current:undefined
  const redo=exceptionDraft(b,a,q)
  let proposed:ActionDraft|undefined
  if(!unfinished){
    if(!current&&candidate)proposed=candidate
    else if(!current&&redo&&redo.kind!=='pilot')proposed=redo
    else if(!current&&a.pending.length&&a.gaps[0])proposed=taskDraft(b,a,'verify',q)
    else {
      const what=current?'核对'+current.title+'的进度':cross?.closed?'跟踪'+cross.source+'的后续采购':o?.stale||p?.stale?'重新核对本地采购凭证':a.bottleneck&&!a.impact?'核对'+a.s.service+'的排期':a.s.name+' · 核对下一步安排'
      const more=current?'与'+current.owner+'核对当前进展。原行动分工保留。':cross?.closed?cross.detail:a.impact?.check?.details||d.sub||a.next
      proposed={type:'action',owner:b.owner,sid,inquiry:q?.id,org:current?.org??cross?.peer.id??a.provider?.id,kind:'custom',title:what.slice(0,140),note:more.slice(0,1400),due:plus(today(),3),refs:unique([...a.relevant,...d.refs,...(o?.refs??[])])}
    }
  }
  const also=proposed?a.actions.find(t=>eligible(t)&&t.title===proposed!.title):undefined
  const selected=unfinished??also
  if(selected&&selected.owner!==b.owner)return
  const next=selected??proposed
  if(!next)return
  const note=cross?.group==='entry'?'先问清采购方缺哪份材料，再请供方补齐。':o?.stage==='stayed'&&!cross?
    (p?.org.name??'第一家')+'已购 '+o.amount+'。请问'+o.who.name+'，大货下单了吗？':
    p?.n!=null&&p.n>0?'已核到首单 '+num(p.n,3)+' '+a.s.unit+'。再核复购和签收，别重复计入年可转量。':
    p?.n===0?'核清还没下单的原因，再决定是否扩大试单。':
    p?'样品已验收，请查第一张本地采购单。':next.note.slice(0,128)
  return {q,a,next,existing:selected,draft:selected?undefined:proposed,items,note}
}
export function receiptFor(b:Book,owner=b.owner){
  return b.handoffs?.findLast(h=>h.to===owner&&b.actions.some(t=>t.id===h.action&&t.owner===owner&&t.status==='open'))
}
export function receiptText(record:Transfer){
  return record.from+' → '+record.to+'。'+record.task+'，'+mmdd(record.due)+' 前。'+record.note
}
export function packTransfer(from:string,to:string,note:string,t:Action,at:string,items:Memento[],inquiry?:Id):Transfer{
  return {id:id(),sid:t.sid,from,to,at,action:t.id,inquiry:inquiry??t.inquiry,task:t.title,due:t.due,note,items}
}
