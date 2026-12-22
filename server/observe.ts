import { createHash } from 'node:crypto'
import type { Book, Observation } from '../shared/types.ts'
import { assess, priority } from '../shared/analysis.ts'
import { id, now, today, unique } from '../shared/format.ts'

// Trading partners, adoption and realized outcomes are evaluated together.
// Keep a new entry only when the recommendation or its evidence actually changes.
export function observe(b:Book,reason:string,at=now()){
  b.observations??=[]
  const changed:Observation[]=[]
  for(const s of b.sectors){
    const a=assess(b,s.id,undefined,today(at))
    const {d,score}=priority(a)
    const last=b.observations.findLast(x=>x.sid===s.id)
    const refs=unique([...d.refs,...a.waits.flatMap(w=>w.refs),...a.slots.refs,...a.batchHours.refs,...d.cost.refs,
      ...a.blocked.flatMap(r=>r.refs),...d.paths.filter(p=>p.key===d.preferred).flatMap(p=>p.refs)])
    const data={
      type:d.kind,focus:d.initial,issue:d.headline,message:d.sub,
      firms:a.slow.map(w=>w.org.id),within:a.waits.filter(w=>w.delta<=0).map(w=>w.org.id),refs,wait:a.waitAvg,target:a.target,
      growth:d.growth,share:d.share.n??null,operating:d.operating.n??null,occupancy:d.occupancy.n??null,
      proposal:d.action,score,action:a.pilot?.id??a.purchase?.orders?.pending?.id??a.purchase?.orders?.last?.t.id??a.purchase?.follow?.id??a.result?.id,
    }
    const signature=createHash('sha256').update(JSON.stringify([data,a.pilot?.status,a.result?.outcome,s.rules])).digest('hex').slice(0,20)
    if(last?.signature===signature)continue
    const entry:Observation={id:id(),sid:s.id,at,reason:reason.slice(0,240),...data,signature}
    b.observations.push(entry)
    changed.push(entry)
    if(!last||last.proposal===entry.proposal&&last.type===entry.type&&last.firms.length===entry.firms.length)continue
    if(b.diary.at(-1)?.title.startsWith('更新策略')&&b.diary.at(-1)?.sid===s.id)continue
    const delta=last.type!==entry.type?'调查线索从'+last.type+'变为'+entry.type+'。':last.firms.length!==entry.firms.length?
      '交期超出预期的企业由 '+last.firms.length+' 家变为 '+entry.firms.length+' 家。':''
    const lead=last.proposal!==entry.proposal?'原安排为“'+last.proposal+'”。':''
    b.diary.push({id:id(),at,sid:s.id,actor:'梦泽',title:'产业观察 · '+entry.proposal,detail:delta+lead+entry.message,refs,action:entry.action})
  }
  return changed
}
