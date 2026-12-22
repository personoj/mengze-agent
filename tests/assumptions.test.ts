import {reviewAnswer} from '../shared/audit.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Store} from '../server/store.ts'
import {assess} from '../shared/analysis.ts'
import {localPlan,runTools,scenarioWords} from '../shared/agent.ts'
import {makeDraft} from '../shared/extract.ts'
import {execute} from '../server/commands.ts'
import {today} from '../shared/format.ts'
import {advise} from '../server/deepseek.ts'
import {changes} from '../shared/schema.ts'
import type {Book} from '../shared/types.ts'
test('租约有效期、订单口径和配电缺口分开核对',()=>{
 const b=create()
 const p=localPlan(b,'园区能接住长澜冷链吗？').plan
 assert.equal(reviewAnswer(b,p,'湖田农产的备用库租约已过期。可用配电850 kVA，电力缺口550kVA。订单覆盖率75.8%。'),undefined)
 for(const s of ['湖田农产3500吨记录已过期。','湖田农产可转3,500吨的材料已失效。','园区电力缺口1550 kVA。','订单覆盖率约为90%。']){
  assert.ok(reviewAnswer(b,p,s),s)
 }
})
function create(){return new Store(':memory:').state()}
function query(b:Book,question:string){
  const {plan}=localPlan(b,question)
  return {plan,a:assess(b,plan.sid,plan)}
}
test('同一句的产能、转单、门槛和电力分别计算，支持中文数词和千分位',()=>{
 const b=create()
 for(const text of ['假设软包装线年产4,000吨，门槛65%，禾川食品能转600吨，项目需电1100kVA，是否值得推进？','禾川能转六百吨时，包装线年产四千吨，门槛百分之六十五，用电一千一百千伏安，够吗？']){
   const {a,plan}=query(b,text)
   assert.equal(a.volume,3000);assert.equal(a.cap,4000);assert.equal(a.load,75)
   assert.equal(plan.open,600);assert.equal(plan.gate,65);assert.equal(plan.needPower,1100)
   assert.equal(a.threshold,2600);assert.match(scenarioWords(plan,a),/禾川食品/)
 }
 const v=query(b,'禾川食品能转2,000吨，泽丰米业能转1000吨，年产6000吨的包装线值得引吗？')
 assert.equal(v.a.volume,3900)
 assert.equal(v.a.load,65)
 assert.equal(assess(b,'pack').load,80)
})
test('电力分给项目的供给、追加增容和项目需求三个口径不能混在一起',()=>{
 const b=create()
 const baseline=assess(b,'cold')
 assert.equal(baseline.resources[0].rest,-550)
 for(const [text,expect] of [
  ['如果长澜冷链用电降到700kVA，园区能接住吗？',150],
  ['长澜冷链落地，园区增容550千伏安后够用吗？',0],
  ['给长澜冷链配电增容到1500kVA，厂房需8400平米',100],
  ['长澜冷链首期只用900千伏安，园区增加100kVA，够不够？',50]
 ] as const){
  const {a}=query(b,text)
  assert.equal(a.resources[0].rest,expect)
  assert.equal(a.verdict,'meet')
 }
 assert.equal(assess(b,'cold').resources[0].rest,-550)
})
test('反事实与客户锁定冲突时显示需要释放的量，超出总量不强行计入',()=>{
 const b=create()
 const items=([['open',600],['bound',1800]] as const).map(([metric,value])=>makeDraft(b,'hechuan',metric,{metric,value,quote:'可转600吨，客户锁定1800吨。'},true))
 execute(b,{type:'record',items})
 const {a,plan}=query(b,'如果禾川食品能转1800吨，江城彩印的约谈线过了吗？')
 assert.equal(a.load,70)
 assert.match(a.releaseTerms,/1,200/)
 assert.ok(runTools(b,plan,'有条件释放').some(r=>r.text.includes('1,200')))
 const excessive=query(b,'禾川能转三千吨，约谈有希望吗？')
 assert.equal(excessive.a.verdict,'check')
 assert.equal(assess(b,'pack').load,50)
})
test('连续追问继承已选假设，可显式退回实际口径，正式记录保持不变',async()=>{
 const b=create(),q=b.inquiries.find(q=>q.sid==='cold')!
 const before=b.facts.length
 const ask=async(question:string,basis?:string)=>{
   const r=await advise(b,{book:b.id,rev:b.rev,question,inquiry:q.id,local:true,basis},()=>{})
   assert.ok(!r.unknown)
   return q.turns.at(-1)!.plan!
 }
 const p=await ask('假设项目只需700kVA，改判吗？')
 assert.equal(p.needPower,700)
 assert.equal((await ask('那厂房需求改成8000平方米呢？')).needPower,700)
 assert.equal((await ask('回到原始条件，结论如何？')).needPower,undefined)
 assert.equal((await ask('现在能谈吗？',q.turns[0].id)).needPower,700)
 assert.equal((await ask('现在可以吗？','base')).needPower,undefined)
 assert.equal(before,b.facts.length)
 assert.equal(q.versions.length,1)
})


test('追根问据时，缺口、覆盖结果、历史采购和已知条件都不会变成假设',()=>{
 const b=create()
 const items=([['open',600],['bound',1800]] as const).map(([metric,value])=>makeDraft(b,'hechuan',metric,{metric,value,quote:'可转600吨，指定1800吨。'},true))
 execute(b,{type:'record',items})
 for(const text of [
   '长澜冷链差的550kVA从哪来？','长澜冷链还缺550千伏安，要找谁？','长澜缺电 550 kVA，为什么不建议整线进园？',
   '长澜冷链的 550kVA 缺口怎么补？','长澜冷链要增容吗？听说配电缺口是五百五十千伏安。',
   '长澜要1400千伏安，但园区只能给850千伏安，这个缺口怎么补？',
   '你看长澜用电差了550kVA，850kVA够吗？','城南物流园能供850千伏安，这条信息哪来的？'
 ]){
   const {plan,a}=query(b,text)
   assert.equal(plan.sid,'cold',text)
   assert.equal(scenarioWords(plan,a),'',text)
   assert.equal(a.resources[0].rest,-550,text)
 }
 for(const text of [
   '为什么禾川回访之后订单覆盖率只有50%，回访前不是80%吗？',
   '软包装线80%的覆盖率怎么来的？','江城彩印的70%门槛是论文里的吗？','禾川食品可转600吨的证据是什么？',
   '禾川实际在本地采购150吨，为何还要暂缓引进？','禾川在本地采购了 150 吨，和可转的 600 吨重复吗？',
   '江城彩印订单覆盖率降到50%，比门槛差多少吨？','禾川食品只可转600吨，说得准吗？',
   '江城彩印的门槛是百分之七十，达到了吗？','江城彩印的 6000 吨设计产能是从哪来的？',
   '给江城彩印的新线补1200吨订单的可能性有多大？','江城彩印离约谈还差1200吨，够不够先见面？'
 ]){
    const {plan,a}=query(b,text)
    assert.equal(scenarioWords(plan,a),'',text)
    assert.equal(a.load,50,text)
    assert.equal(a.rate,70,text)
 }
})
test('一句话里能同时引用旧缺口与提出新条件，调低约谈门槛和缩小产能也可独立测算',()=>{
 const b=create()
 for(const [text,rest]of [
   ['长澜冷链还差550千伏安。如果园区再补300千伏安，还差多少？',-250],
   ['长澜需要1400千伏安，如果首期只用700千伏安，能接吗？',150],
   ['长澜缺550kVA，园区增容到1500kVA呢？',100],
   ['长澜冷链需求从1,400千伏安改为700千伏安，园区现在够吗？',150],
   ['园区新加 300kVA，长澜项目需要 1100kVA，可以谈吗？',50]
 ] as const){
   const {plan,a}=query(b,text)
   assert.equal(a.resources[0].rest,rest,text+' '+scenarioWords(plan,a))
   assert.equal(plan.intent,'host')
 }
 for(const text of ['把江城彩印规模缩到四千吨行吗？','如果软包装线的年产能由六千吨降到4000吨，值得做吗？']){
   const {plan,a}=query(b,text)
   assert.equal(plan.intent,'fit',text)
   assert.equal(plan.capacity,4000,text)
   assert.equal(a.load,120)
 }
 for(const text of ['江城彩印把约谈线从70%降到65%，能谈吗？','如果江城彩印把门槛降到百分之六十五呢？','江城彩印调低到65%的门槛呢？']){
   assert.equal(query(b,text).plan.gate,65,text)
 }
})
test('把已核的客户指定量放开一部分，按原可转量增加，独立于首单和实际采购',()=>{
 const b=create()
 const items=([['open',600],['bound',1800]] as const).map(([metric,value])=>makeDraft(b,'hechuan',metric,{metric,value,quote:'可转600吨，指定1800吨。'},true))
 execute(b,{type:'record',items})
 for(const [text,amount]of [
   ['如果禾川食品的客户同意放开一半指定订单呢？',1500],
   ['禾川锁定的1800吨中放开1200吨，有机会重谈吗？',1800],
   ['如果禾川指定订单里能释放三分之二呢？',1800],
   ['假设禾川能解锁500吨，再引生产线值得吗？',1100],
   ['如果禾川客户同意解除全部锁定，覆盖率多少？',2400],
   ['如果禾川可以再转600吨呢？',1200],
   ['禾川可转量从600吨提高到1800吨，能见江城彩印吗？',1800],
 ] as const){
   const {plan,a}=query(b,text)
   assert.equal(plan.open,amount,text+' '+scenarioWords(plan,a))
   assert.equal(plan.org,'hechuan')
   assert.equal(a.volume,2400+amount)
   assert.equal(a.cap,6000)
   assert.equal(assess(b,'pack').load,50)
 }
})



test('行业需求、缺口和可供余量不能混用，单月转单量不外推全年',()=>{
 const b=create()
 const cold=query(b,'如果长澜电力缺口降到100kVA，园区能接吗？')
 assert.equal(cold.a.resources[0].need,1400)
 assert.equal(cold.a.resources[0].rest,-100)
 assert.equal(cold.plan.gapPower,100)
 assert.match(scenarioWords(cold.plan,cold.a),/反推/)
 const q=query(b,'如果禾川能转1800吨，电力缺口变成500kVA，还能招吗？')
 assert.equal(q.a.resources[0].rest,-500)
 assert.equal(q.a.volume,4200)
 assert.equal(q.a.resources[0].need,1800)
 const one=query(b,'上个月禾川能转200吨，按全年算这条线够吗？')
 assert.equal(one.plan.open,undefined)
 assert.equal(one.a.volume,4800)
 assert.match(one.plan.periodNote!,/月度/)
 assert.equal(query(b,'禾川上月能转200吨，明年能转2000吨，会谈吗？').plan.open,2000)
 assert.equal(assess(b,'cold').resources[0].rest,-550)
})



test('新增买家的意向单列，基准量、已核实量与正式方案保持不变',async()=>{
 const b=create()
 const items=([['open',600],['bound',1800]] as const).map(([metric,value])=>makeDraft(b,'hechuan',metric,{metric,value,quote:'能转六百吨，余下一千八百吨是指定供方。'},true))
 execute(b,{type:'record',items})
 const initial=assess(b,'pack')
 const q=b.inquiries.find(i=>i.id==='pack-case')!
 const tags=[q.versions.length,b.facts.length,b.actions.length]
 for(const text of ['如果软包装再有一家新买家，明年能转 1,200 吨，可以约谈吗？','另一家包装买家愿意转一千二百吨，值得约谈吗？','包装线多拿到1200吨的订单，还要不要约？','如果软包装新增一笔1200吨的可转订单呢？']){
   const {plan,a}=query(b,text)
   assert.equal(plan.supplement,1200,text)
   assert.equal(plan.open,undefined)
   assert.equal(a.volume,4200);assert.equal(a.baseVolume,3000)
   assert.equal(a.load,70);assert.equal(a.deficit,0)
   assert.equal(a.verifiedVolume,initial.verifiedVolume)
   assert.equal(a.rows.find(r=>r.org.id==='hechuan')?.amount,600)
   assert.ok(a.rows.every(r=>!r.release))
   assert.match(a.next,/新买家/)
   assert.match(a.releaseTerms,/重叠/)
   assert.match(scenarioWords(plan,a),/新买家/)
   assert.ok(reviewAnswer(b,plan,'新买家待核实，下一步预约项目方。'))
   assert.equal(reviewAnswer(b,plan,'按假设测算，核实新买家和订单年度之前暂不安排约谈。'),undefined)
 }
 const below=query(b,'如果软包装再多一笔1,199.99吨的可转订单，还该招吗？')
 assert.equal(below.a.verdict,'hold');assert.equal(below.a.deficit,.01)
 const mixed=query(b,'如果再来一家能转1200吨的企业，禾川能转900吨，包装线如何？')
 assert.equal(mixed.a.volume,4500)
 assert.equal(mixed.plan.open,900)
 assert.equal(mixed.plan.supplement,1200)
 assert.match(mixed.a.releaseTerms,/300/)
 const ask=async(question:string)=>{
   const r=await advise(b,{book:b.id,rev:b.rev,question,inquiry:q.id,local:true},()=>{})
   assert.ok(!r.unknown)
   return q.turns.at(-1)!.plan!
 }
 assert.equal((await ask('若另有一家能转 1,200 吨呢？')).supplement,1200)
 assert.equal((await ask('门槛提高到75%呢？')).supplement,1200)
 const reduced=await ask('不算这笔新增意向呢？')
 assert.equal(reduced.supplement,undefined)
 assert.equal(reduced.gate,75)
 assert.deepEqual([q.versions.length,b.facts.length,b.actions.length],tags)
 assert.equal(assess(b,'pack').load,50)
})
test('拿到订单、上月数量和否定说法不能抬高未来一年的意向',()=>{
 const b=create()
 for(const text of ['如果包装线新买家说不能转1200吨呢？','假如江城彩印多一笔签收1200吨的大货，还招吗？','如果新买家上月能转200吨，软包装该招吗？','如果包装线有一家新客户每个月能转200吨呢？']){
   const {plan,a}=query(b,text)
   assert.equal(plan.open,undefined,text)
   assert.equal(plan.supplement,undefined,text)
   assert.equal(a.load,80)
   if(text.includes('月'))assert.match(plan.periodNote!,/月度.+新买家/)
 }
 const tool=query(b,'云岑精工如果另有一个客户，能转8000件，够约谈吗？')
 assert.equal(tool.a.load,90)
 const cold=query(b,'冷链如果另有买家能转1200吨，能谈吗？')
 assert.equal(cold.a.volume,10300)
 assert.equal(cold.a.verdict,'blocked')
})
