import {test} from 'node:test'
import assert from 'node:assert/strict'
import {seed} from '../server/seed.ts'
import {execute} from '../server/commands.ts'
import {makeDraft} from '../shared/extract.ts'
import {assess} from '../shared/analysis.ts'
import {changes} from '../shared/schema.ts'
import {purchaseDraft,taskDraft} from '../shared/plans.ts'
import {transferOffer,receiptFor,unwrap} from '../shared/relay.ts'
import {today} from '../shared/format.ts'

function throughReview(){
 const b=seed(),q=b.inquiries[0]
 const items=([['open',600],['bound',1800],['lead',21],['goal',7]] as const).map(([metric,value])=>makeDraft(b,'hechuan',metric,{metric,value,quote:'可转600吨，锁定1800吨，需21天打样，希望7天。'},true))
 execute(b,{type:'record',items})
 const a=()=>assess(b,q.sid)
 const trial={...taskDraft(b,a(),'pilot',q),participants:a().slow.map(r=>r.org.id)}
 execute(b,trial)
 const t=b.actions.at(-1)!
 execute(b,{type:'finish',action:t.id,result:{summary:'三批打样均合格',deliveries:trial.participants.map((org,i)=>({org,days:[6,5,7][i],passed:true,note:'收货'})),cost:2.1}})
 const purchase=purchaseDraft(b,a(),q)!
 execute(b,purchase)
 const invoice=makeDraft(b,'hechuan','landed',{metric:'landed',value:60,quote:'本地采购60吨'},true)
 execute(b,{type:'record',task:b.actions.at(-1)!.id,items:[{...invoice,trust:'verified',origin:'项目记录'}]})
 execute(b,purchaseDraft(b,a(),q)!)
 execute(b,{type:'finish',action:b.actions.at(-1)!.id,result:{summary:'本次签收90吨',transaction:{day:today(),quantity:90,agreed:10,received:9,peak:true,source:'凭证-2',note:'旺季按时'}}})
 return {b,q,a}
}
test('交接时只产生或转交一件事。历史记录、签收与采购不因换人改变',()=>{
 const {b,q,a}=throughReview()
 const offer=transferOffer(b,q.sid,q.id)!
 assert.equal(offer.next.org,'rice')
 assert.equal(offer.next.kind,'verify')
 const before=structuredClone(b)
 const deliver=changes.parse({type:'handover',sid:'pack',inquiry:q.id,title:offer.next.title,to:'许青禾',note:'请先核对大货采购'})
 execute(b,deliver)
 assert.equal(b.actions.length,before.actions.length+1)
 const saved=b.actions.at(-1)!
 assert.equal(saved.owner,'许青禾')
 assert.equal(saved.title,offer.next.title)
 assert.equal(b.owner,saved.owner)
 assert.deepEqual(before.actions,b.actions.slice(0,-1))
 assert.deepEqual(b.facts,before.facts)
 assert.deepEqual(b.inquiries,before.inquiries)
 assert.deepEqual(b.diary.slice(0,before.diary.length),before.diary)
 const packet=receiptFor(b)!
 assert.equal(packet.action,saved.id)
 assert.equal(packet.items.length,3)
 assert.ok(packet.items.some(x=>unwrap(b,x).kind==='consignment'))
 assert.equal(packet.from,before.owner)
 assert.equal(a().purchase?.orders?.sum,150)
 assert.equal(a().load,50)
 assert.throws(()=>execute(b,deliver))
 const next=transferOffer(b,q.sid,q.id)!
 assert.equal(next.existing?.id,saved.id)
 const oldPacket=structuredClone(packet)
 execute(b,{type:'handover',to:'林秋',note:'交回这件事',sid:q.sid,title:saved.title,inquiry:q.id,existing:saved.id})
 assert.deepEqual(packet,oldPacket)
 assert.equal(b.actions.length,before.actions.length+1)
 assert.equal(receiptFor(b)?.to,'林秋')
 assert.equal(receiptFor(b,'许青禾'),undefined)
 const feedback=makeDraft(b,'rice','bulk',{metric:'bulk',value:'客户没批供应商，还差检测报告。',quote:'客户没批供应商，还差检测报告。'},false)
 execute(b,{type:'record',task:saved.id,items:[feedback]})
 assert.equal(receiptFor(b),undefined)
 assert.equal(b.actions.at(-1)?.status,'done')
 assert.equal(a().purchase?.orders?.cross?.group,'entry')
 assert.deepEqual(packet,oldPacket)
})
test('交接预览过期时不修改分工，不产生新行动',()=>{
 const {b,q}=throughReview()
 const before=structuredClone(b)
 assert.throws(()=>execute(b,{type:'handover',to:'许青禾',note:'',sid:q.sid,title:'旧的提案',inquiry:q.id}))
 assert.deepEqual(b,before)
})
