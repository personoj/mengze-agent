import { useTestDirections } from './directions.fixture.ts'
import {test}from'node:test'
import assert from'node:assert/strict'
import {seed}from'../server/seed.ts'
import {execute}from'../server/commands.ts'
import {hearing,minute,minuteDrafts,meetingRequest}from'../shared/hearing.ts'
import {makeDraft}from'../shared/extract.ts'
import {answerTag,runTools,localPlan}from'../shared/agent.ts'
import {releaseTrial,designatedOrders}from'../shared/dispatch.ts'
import {council}from'../shared/council.ts'
import {allLocal}from'../shared/flows.ts'
import {proposal}from'../shared/mandate.ts'
import {today}from'../shared/format.ts'

const setUp=()=>{
 const b=seed()
 const ask='明天还要和江城彩印谈这条线吗？'
 const q=meetingRequest(b,ask)!
 assert.equal(q.id,'pack-case')
 execute(b,{type:'issue',sid:q.sid,question:ask})
 const h=hearing(b,q)!
 assert.equal(h.task?.last.questionFromUser,ask)
 return {b,h,q,p:h.p,ask}
}
test('一句委托映射到原定约谈。别的产业和新设条件仍走原有研判器',()=>{
 const {b,p,h}=setUp()
 assert.equal(p.required,1800)
 assert.equal(h.gate.metric,'gross')
 assert.equal(h.waiting,true)
 assert.equal(h.appointment?.status,'open')
 for(const question of ['长澜冷链还要不要约谈？','先算一算，如果禾川只有600吨够吗？','怎么回访禾川食品？','找一个新的冷链项目','先别打，我有一份纪要','这周哪个产业先做？'])assert.equal(meetingRequest(b,question),undefined,question)
})
test('同一个数字按试算、上月和全年处理，只有年度口径能请求确认',()=>{
 const {b,p}=setUp()
 const before=structuredClone(b)
 for(const [words,key]of [['','empty'],['先按600吨试算','test'],['我听说能转600吨','ask'],['上月能转600吨','scope'],['未来一年能转回本地600吨','ready'],['未来一年能转600吨，另外1900吨客户指定','conflict'],['泽丰米业说全年能转600吨','conflict']]){
   const check=minute(b,p,words)
   assert.equal(check.kind,key,words)
   assert.equal(minuteDrafts(b,p,check,'本地走访').length>0,key==='ready')
 }
 assert.deepEqual(before,b)
})
test('补充纪要跳过回访。单月不年化、旧外协不被覆盖，约谈继续保留',()=>{
 const {b,p,q,h}=setUp()
 const note='周经理说上个月能转给本地六百吨。\n补充说明，未来一年可转两千吨，另四百吨客户指定。'
 const checked=minute(b,p,note)
 assert.equal(checked.kind,'ready')
 assert.equal(checked.value,2000)
 assert.equal(checked.restricted,400)
 assert.equal(checked.other?.period,'月度')
 const receipt=minuteDrafts(b,p,checked,'企业走访纪要附件')
 execute(b,{type:'record',items:receipt})
 const after=hearing(b,q)!
 assert.equal(b.interviews.length,0)
 assert.equal(after.p.gross,2400)
 assert.equal(after.p.max,2000)
 assert.equal(after.p.row.amount,2000)
 assert.equal(after.receipt?.source,'企业走访纪要附件')
 assert.equal(after.receipt?.trust,'reported')
 assert.equal(after.waiting,false)
 assert.equal(after.appointment?.status,'open')
 assert.equal(after.latest.verdict,'prepare')
 assert.equal(after.previous!.id,h.latest.id)
 assert.equal(after.directTrial,false)
})
test('确认可转600吨以后，撤回建议并保留园区数据。三家交期汇合才安排共同试单',()=>{
 const {b,p,q,h}=setUp()
 const note=minute(b,p,'明年能转600吨，另有1800吨客户指定。打样要21天，希望7天。')
 assert.equal(note.kind,'ready')
 const items=minuteDrafts(b,p,note,'禾川调研')
 execute(b,{type:'record',items})
 const updated=hearing(b,q)!
 assert.equal(updated.p.a.slow.length,3)
 assert.equal(updated.p.a.waitAvg,18)
 assert.equal(updated.p.a.targetAvg,7)
 assert.equal(updated.p.a.volume,3000)
 assert.equal(updated.appointment?.status,'withdrawn')
 assert.equal(updated.directTrial,true)
 assert.equal(updated.latest.load,50)
 assert.equal(updated.before,4800)
 assert.deepEqual(h.p.a.resources,updated.p.a.resources)
 const correction=minute(b,updated.p,'更正，明年可转2000吨，其余400吨客户指定。')
 assert.equal(correction.kind,'ready')
 assert.equal(correction.value,2000)
})
test('地域信息按事项绑定。改选城市后，旧答复失效，测算和约谈不变',t=>{
 useTestDirections(t)
 const {b,p,q}=setUp()
 const second=structuredClone(q)
 second.id='pack-other'
 b.inquiries.push(second)
 const inScope=allLocal.filter(r=>r.kind==='people'&&r.dir==='in'&&r.scope==='xiaogan')
 const w=inScope.find(r=>r.from==='武汉市')!,e=inScope.find(r=>r.from==='鄂州市')!
 execute(b,{type:'direction',link:w.id,inquiry:q.id,sid:'pack'})
 const text='为什么选武汉，流空间分析有什么依据？'
 const {plan}=localPlan(b,text,q)
 const hash=answerTag(b,plan)
 execute(b,{type:'direction',link:e.id,inquiry:second.id,sid:'pack'})
 assert.equal(hash,answerTag(b,plan))
 const proof=runTools(b,plan,text).find(t=>t.name==='查流空间联系')
 assert.match(proof!.text,/武汉市 至 孝感市/)
 assert.doesNotMatch(proof!.text,/楚东新材/)
 assert.equal(q.versions.length,1)
 execute(b,{type:'direction',link:e.id,inquiry:q.id,sid:'pack'})
 assert.notEqual(hash,answerTag(b,plan))
 assert.equal(p.active?.status,'open')
 assert.equal(q.versions[0].load,80)
})
test('本地原文需人工核对。采用后交办引用，暂停后可以追溯',()=>{
 const {b,q}=setUp()
 const before=structuredClone(proposal(b,'pack'))
 const paper={type:'paper' as const,title:'虚拟园区闲置设备调研',issuer:'园区运营专班',date:today(),extent:'测试园区 · 食品包装',url:'',section:'小批量打样',body:'拟设立共享制造平台，盘点企业闲置工位。合作批次需控制稼动风险。',index:0}
 execute(b,paper)
 const doc=b.papers!.at(-1)!
 assert.equal(proposal(b,'pack').docs.includes(doc.id),false)
 execute(b,{type:'read',doc:doc.id,used:true,note:'核对供需适用性'})
 assert.notEqual(proposal(b,'pack').guard,before.guard)
 execute(b,{type:'issue',sid:'pack'})
 const hand=b.assignments!.at(-1)!
 assert.ok(hand.docs.includes(doc.id))
 execute(b,{type:'read',doc:doc.id,used:false,note:'范围有待补充'})
 assert.equal(proposal(b,'pack').docs.includes(doc.id),false)
 assert.ok(hand.docs.includes(doc.id))
 assert.equal(q.versions.length,1)
 assert.equal(council(b).order[0],'pack')
})

test('不把问句、估计、负数、其他买家和两个未统一的数字当承诺',()=>{
 const {b,p}=setUp()
 for(const example of [
  '明年能转1800吨吗？','明年不一定能转600吨。','明年大约可转1200吨。','明年可能能转1800吨',
  '明年能转-600吨','明年能转600吨。该数是单月量。','泽丰说明年可转两千吨',
  '明年能转1,800吨。另一处说明年能转2000吨。','今明两年能转300吨。','明年可转约两千吨'
 ]){
  const read=minute(b,p,example)
  assert.notEqual(read.kind,'ready',example)
  assert.equal(minuteDrafts(b,p,read,'新纪要').length,0)
 }
 assert.equal(minute(b,p,'周经理说明年能转给汇彩包装600吨。').kind,'ready')
 const spoken=minute(b,p,'明年能转一千八吨。')
 assert.equal(spoken.value,1800)
 assert.equal(minute(b,p,'明年能转一千零八吨。').value,1008)
 assert.equal(minute(b,p,'明年可转零吨').value,0)
})
test('同一句内改口，保留上下文并仅计算更正后的量；条件恢复也需人工另约',()=>{
 const {b,p,q}=setUp()
 const original='明年能转600吨，另外1800吨客户指定。'
 execute(b,{type:'record',items:minuteDrafts(b,p,minute(b,p,original),'走访一')})
 const down=hearing(b,q)!
 assert.equal(down.appointment?.status,'withdrawn')
 const text='明年可转600吨，不对，实际能转2000吨，其余400吨客户指定。'
 const corrected=minute(b,down.p,text)
 assert.equal(corrected.kind,'ready')
 assert.equal(corrected.value,2000)
 const items=minuteDrafts(b,down.p,corrected,'周经理书面更正')
 assert.equal(items.find(r=>r.metric==='open')?.quote,text)
 execute(b,{type:'record',items})
 const up=hearing(b,q)!
 assert.ok(up.canRebook)
 assert.equal(up.p.row.amount,2000)
 assert.equal(up.appointment?.status,'withdrawn')
 assert.equal(up.p.active,undefined)
 assert.equal(q.versions.length,3)
})
test('来源相同的纪要不能自动覆盖已核订单，对照后相同数量按并列保留',()=>{
 const {b,p,q}=setUp()
 const checked=makeDraft(b,p.row.org.id,'open',{metric:'open',value:2000,quote:'企业提供了2000吨的脱敏排产表。'})
 execute(b,{type:'record',items:[{...checked,trust:'verified',source:'已核排产表'}]})
 const h=hearing(b,q)!
 const smaller=minute(b,h.p,'明年只能转600吨。')
 assert.equal(smaller.kind,'conflict')
 assert.equal(smaller.prior?.value,2000)
 assert.deepEqual(minuteDrafts(b,h.p,smaller,'新纪要'),[])
 const same=minute(b,h.p,'明年能转2000吨。')
 assert.equal(same.kind,'ready')
 const draft=minuteDrafts(b,h.p,same,'附件摘要')
 assert.equal(draft[0].resolution,'alongside')
 execute(b,{type:'record',items:draft})
 assert.equal(hearing(b,q)?.receipt?.trust,'verified')
 assert.equal(hearing(b,q)?.p.a.volume,4400)
})

test('在原研判里追问放开一半，核实的量和需要客户另行同意的量分别计算',()=>{
 const {b,p,q}=setUp()
 assert.equal(releaseTrial(b,p,'客户愿意放开一半呢'),undefined)
 const note=minute(b,p,'明年能转600吨，另1800吨是客户指定的。')
 execute(b,{type:'record',items:minuteDrafts(b,p,note,'走访')})
 const after=hearing(b,q)!,p2=after.p,saved=structuredClone(b)
 assert.equal(releaseTrial(b,p2,'如果客户愿意放开一半指定订单呢？'),1500)
 const t=designatedOrders(p2,1500)
 assert.equal(t.short,1200)
 assert.equal(t.shift,900)
 assert.equal(t.covered.diff,-300)
 assert.equal(t.covered.rate,65)
 assert.equal(releaseTrial(b,p2,'要是放开三分之二呢？'),p2.required)
 assert.equal(releaseTrial(b,p2,'客户同意放开1200吨呢'),1800)
 assert.equal(releaseTrial(b,p2,'客户愿意放开50%'),1500)
 assert.equal(releaseTrial(b,p2,'放开全部呢？'),2400)
 for(const question of ['客户不能放开一半','同意了，已放开一半','释放厂房一半','泽丰放开一半','去年放开900吨','释放一半并调整产能'])assert.equal(releaseTrial(b,p2,question),undefined)
 assert.equal(minute(b,p2,'明年能转2000吨').needsRelease?.id,p2.row.bound.fact?.id)
 assert.deepEqual(b,saved)
})
