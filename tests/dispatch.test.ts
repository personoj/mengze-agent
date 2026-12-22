import { useTestDirections } from './directions.fixture.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import {seed} from '../server/seed.ts'
import {execute} from '../server/commands.ts'
import {pivot,tryOpen,direct} from '../shared/dispatch.ts'
import {makeDraft} from '../shared/extract.ts'
import {council} from '../shared/council.ts'
import {proposal} from '../shared/mandate.ts'
import {focusGoal,filesFor} from '../shared/planning.ts'
import {onFile,allLocal,away} from '../shared/flows.ts'

function entry(){
 const b=seed(),q=b.inquiries.find(q=>q.id==='pack-case')!
 const p=pivot(b,q)!
 return {b,q,p}
}
test('问一句、一份新纪要、补证和暂缓进入同一事项的不同操作',()=>{
 const {b,p}=entry()
 assert.equal(p.required,1800)
 assert.equal(p.base,2400)
 assert.equal(p.threshold,4200)
 for(const text of ['为什么是1,800吨？','一千八百吨是怎么算的？','这笔订单至少要多少才够？','约谈线的依据是什么？'])assert.equal(direct(b,p,text)?.kind,'why',text)
 for(const [text,n] of [['我有新纪要，先按 600 吨试算',600],['先按两千吨看看',2000],['禾川只能转零吨',0],['改成 2,200 吨',2200],['按0.16万吨，够不够',1600],['我说错了，改为六百',600],['如果只能转回 1,200 吨，还值得约谈吗？',1200],['先按1800吨，不对，改为600吨',600]] as const){
    const r=direct(b,p,text)
    assert.equal(r?.kind==='test'?r.value:undefined,n,text)
 }
 for(const text of ['上个月能转六百吨','单月能转600吨','把单月100吨代入','本月只有600吨','先按每月600吨','客户指定1800吨','我有新纪要，上年只有600吨','禾川有1200吨和400吨','先按-600吨算'])assert.equal(direct(b,p,text)?.kind,'clarify',text)
 for(const text of ['泽丰米业能转600吨','多家新买家新增600吨','产能10000吨能谈吗','产能改成6000吨','用电改为600千伏安','换成冷链物流试算','县域共生分型是什么'])assert.notEqual(direct(b,p,text)?.kind,'test',text)
 assert.equal(direct(b,p,'请先问清禾川')?.kind,'call')
 assert.equal(direct(b,p,'先暂缓约谈')?.kind,'pause')
 assert.equal(direct(b,p,'我有新纪要')?.kind,'note')
 assert.equal(direct(b,p,'为什么优先解决这件事？')?.kind,'origin')
 assert.equal(direct(b,p,'先去哪里找？')?.kind,'flow')
})
test('临时改变数字保留原计划，经办人暂停与恢复独立，正式入库才重算撤回',()=>{
 const {b,p,q}=entry()
 const copy=structuredClone(b)
 assert.equal(tryOpen(p,600).rate,50)
 assert.equal(tryOpen(p,600).diff,-1200)
 assert.equal(tryOpen(p,2000).enough,true)
 assert.equal(tryOpen(p,2500).within,false)
 assert.equal(tryOpen(p,1800).rate,70)
 assert.equal(tryOpen(p,1799.99).enough,false)
 assert.deepEqual(b,copy)
 execute(b,{type:'pause',action:p.active!.id,reason:'等企业核实转单量',resume:false})
 assert.equal(pivot(b,q)!.active!.status,'paused')
 execute(b,{type:'pause',action:p.active!.id,reason:'先做条件性沟通',resume:true})
 assert.equal(pivot(b,q)!.active!.status,'open')
 const d=makeDraft(b,p.row.org.id,'open',{metric:'open',value:600,quote:'未来一年可转回本地600吨。'})
 execute(b,{type:'record',items:[{...d,origin:'资料摘录',source:'走访纪要甲'}]})
 assert.equal(q.versions.length,2)
 assert.equal(q.versions[1].load,50)
 assert.equal(p.active!.status,'withdrawn')
 assert.equal(pivot(b,q),undefined)
})
test('门槛随年产能、筛选条件和其他企业订单变化，留存原先交办的条件',()=>{
 const {b,p,q}=entry()
 execute(b,{type:'issue',sid:'pack'})
 const was=b.assignments!.at(-1)!
 assert.match(was.check,/1,800/)
 const revised=makeDraft(b,p.a.lead!.id,'gate',{metric:'gate',value:65,quote:'约谈线下调为65%'})
 execute(b,{type:'record',items:[{...revised,trust:'verified',source:'项目方新条件'}]})
 assert.equal(pivot(b,q)!.required,1500)
 assert.match(proposal(b,'pack').check,/1,500/)
 assert.match(was.check,/1,800/)
 const orders=makeDraft(b,p.rest[0].org.id,'open',{metric:'open',value:p.rest[0].amount-100,quote:'订单减少一百吨。'})
 execute(b,{type:'record',items:[{...orders,trust:'verified',source:'复核后订单表'}]})
 assert.equal(pivot(b,q)!.required,1600)
})
test('换目标后实际交办不同产业，规划原件与后续停引分开，区域线索不跨任务',t=>{
 useTestDirections(t)
 const {b,q}=entry()
 assert.equal(council(b).order[0],'pack')
 const ref=filesFor(b).find(d=>d.topic==='shared')!
 execute(b,{type:'read',doc:ref.id,used:true,note:'核对快反条款'})
 execute(b,{type:'issue',sid:'pack'})
 const issued=b.assignments!.at(-1)!
 assert.ok(issued.docs.includes(ref.id))
 execute(b,{type:'read',doc:ref.id,used:false,note:'需另查适用范围'})
 assert.equal(proposal(b,'pack').docs.includes(ref.id),false)
 assert.ok(issued.docs.includes(ref.id))
 const link=allLocal.find(k=>k.kind==='people'&&k.scope==='xiaogan'&&k.dir==='in'&&k.rank===1)!
 execute(b,{type:'direction',sid:'pack',inquiry:q.id,link:link.id})
 assert.equal(onFile(b,'pack',q)?.link.id,link.id)
 assert.equal(onFile(b,'tool',b.inquiries.find(q=>q.sid==='tool')),undefined)
 for(const [goal,sid] of [['opening','cold'],['skills','tool'],['supply','pack']] as const){
   execute(b,{type:'target',goal})
   assert.equal(focusGoal(b),goal)
   assert.equal(council(b).order[0],sid)
   execute(b,{type:'issue',sid})
   const fresh=b.assignments!.at(-1)!
   assert.equal(fresh.sid,sid)
   assert.equal(fresh.inquiry,sid+'-case')
   assert.equal(fresh.goal,goal)
 }
})
