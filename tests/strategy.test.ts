import test from 'node:test'
import assert from 'node:assert/strict'
import {signals} from '../shared/signals.ts'
import { evolution } from '../shared/evolution.ts'
import { Store } from '../server/store.ts'
import { assess,diagnose,priority } from '../shared/analysis.ts'
import { plus,today } from '../shared/format.ts'
import type { Draft, Metric, Outcome } from '../shared/types.ts'
import type { Command } from '../shared/schema.ts'
import { execute } from '../server/commands.ts'
import { seed } from '../server/seed.ts'
import { taskDraft,exceptionDraft } from '../src/plans.ts'

const value=(org:string,metric:Metric,n:number):Draft=>({org,metric,value:n,date:today(),days:90,scope:'试单',source:'试单排程',origin:'走访',trust:'verified',quote:'运营方口径',resolution:'replace'})
function scenario(){
  const db=new Store(':memory:')
  let b=db.state()
  const apply=(command:Command)=>{b=db.change(b.id,b.rev,command)}
  const stats=()=>assess(b,'pack')
  const report=(result:Omit<Outcome,'at'>)=>{
    apply(taskDraft(b,stats(),'pilot',b.inquiries[0]))
    const t=b.actions.at(-1)!
    apply({type:'finish',action:t.id,result})
  }
  return {db,apply,stats,report,book:()=>b}
}
test('共性问题需按实际可用小时试排，容量不足改为技改，原结论留档',()=>{
  const {db,apply,stats,book}=scenario()
  assert.equal(stats().maxBatches,8)
  assert.equal(stats().trialHours,36)
  assert.equal(diagnose(stats()).preferred,'pilot')
  apply({type:'record',items:[value('huicai','slots',25)]})
  assert.equal(stats().maxBatches,2)
  assert.equal(stats().capacityShortfall,true)
  assert.equal(diagnose(stats()).preferred,'upgrade')
  const log=book().observations!.filter(x=>x.sid==='pack')
  assert.equal(log.length,2)
  assert.match(log[0].proposal,/共享/)
  assert.match(log[1].proposal,/评估/)
  assert.equal(book().inquiries[0].versions.length,1)
  db.close()
})
test('预算、验收、交期分别控制是否可以扩围',()=>{
  for(const [days,pass,cost,word] of [[6,3,3,'超支'],[7,2,2,'未通过'],[10,3,1,'排队'],[7,3,2.4,'扩大']] as const){
    const {db,report,stats}=scenario()
    report({days,pass,count:3,cost,summary:'试单情况'})
    assert.equal(stats().result?.plannedCost,2.4)
    assert.ok(stats().impact?.title.includes(word))
    assert.equal(priority(stats()).rank,word==='扩大'?1:5)
    db.close()
  }
})
test('同目标连续试单累计验收批次，调查更新不篡改行动基线',()=>{
  const {db,report,stats,apply}=scenario()
  report({days:6,pass:2,count:2,cost:1.8,summary:'首轮试单'})
  assert.equal(stats().impact?.accepted,2)
  assert.equal(stats().impact?.enough,false)
  apply({type:'record',items:[value('rice','lead',45)]})
  assert.equal(stats().impact?.baseline,16.5)
  report({days:5,pass:1,count:1,cost:0.8,summary:'追加试单'})
  assert.equal(stats().impact?.accepted,3);assert.equal(stats().impact?.enough,true)
  db.close()
})
test('业务观测改变调查优先级，不改变县域研究分型',()=>{
  const {db,apply,stats}=scenario()
  assert.equal(diagnose(stats()).kind,'依附型')
  apply({type:'record',items:[value('stat-pack','share',58)]})
  assert.equal(diagnose(stats()).operational,'交期瓶颈')
  apply({type:'record',items:[value('stat-pack','operating',50)]})
  assert.equal(diagnose(stats()).operational,'投产留存')
  apply({type:'record',items:[value('stat-pack','output',20),value('park-pack','occupancy',60)]})
  assert.equal(diagnose(stats()).operational,'存量盘活')
  assert.equal(diagnose(stats()).kind,'依附型')
  assert.equal(stats().bottleneck,true)
  db.close()
})
test('假设不替代已核实事实，过期订单退出正式测算',()=>{
  const b=seed()
  execute(b,{type:'record',items:[{...value('rice','open',200),origin:'测算假设'}]})
  assert.equal(assess(b,'pack').volume,4800)
  execute(b,{type:'record',items:[{...value('rice','open',1300),date:plus(today(),-130)}]})
  const a=assess(b,'pack')
  assert.equal(a.verdict,'check');assert.ok(a.gaps.find(x=>x.org.id==='rice'&&x.type==='过期'))
})


test('退回样袋先定位批次。仅一批封口或印样退回可单独复验，超支、超期和资质问题先调查',()=>{
 for(const [issue,days,cost,subject,retry] of [
  ['封口起皱，需要返工',7,2.1,'封口',true],
  ['印刷样袋与签样稿色差明显',7,2.1,'印样',true],
  ['资质证明不全',6,2.1,'准入材料',false],
  ['袋口热封不平',12,2.1,'封口',false],
  ['封边返工',6,2.7,'封口',false],
  ['',7,2.1,'退回样品',false],
 ] as const){
    const {db,apply,stats,book}=scenario()
    const participants=['rice','lotus']
    apply({...taskDraft(book(),stats(),'pilot',book().inquiries[0]),participants})
    const task=book().actions.at(-1)!
    apply({type:'finish',action:task.id,result:{summary:'演练回单',days:(days+6)/2,count:2,pass:1,cost,
      deliveries:[{org:'rice',passed:true,days:6,note:'实收'},{org:'lotus',passed:false,days,note:issue}]}})
    const a=stats(),problem=a.impact!.check!
    assert.ok(!a.completedTrial&&!a.purchase)
    assert.equal(problem.buyer.name,'汀兰食品')
    assert.equal(problem.subject,subject)
    assert.equal(problem.retry,retry)
    const directive=exceptionDraft(book(),a,book().inquiries[0])!
    assert.match(directive.note,/汀兰食品/)
    assert.match(directive.note,/汇彩包装/)
    if(retry)assert.deepEqual(directive.participants,['lotus'])
    else assert.equal(directive.kind,'verify')
    db.close()
 }
})



test('按时的企业也是一次观察。只把超期企业纳入均值，后续变化保留前次依据',()=>{
  const {db,apply,book}=scenario()
  const log=()=>book().observations!.filter(x=>x.sid==='cold')
  const orig=log()[0]
  apply({type:'record',items:[value('lake','lead',1),value('lake','goal',1)]})
  const one=log()[1]
  assert.ok(one.within?.includes('lake'))
  assert.equal(one.wait,orig.wait)
  const hit=evolution(book(),one,orig)
  assert.match(hit.title,/湖田农产达到/)
  assert.equal(hit.badge,'方向保留')
  assert.match(hit.description,/按期企业不计入/)
  apply({type:'record',items:[value('lake','lead',4)]})
  const two=log()[2]
  const change=evolution(book(),two,one)
  assert.ok(two.firms.includes('lake'))
  assert.notEqual(hit.source?.id,change.source?.id)
  assert.ok(hit.refs.includes(hit.source!.id)&&!hit.refs.includes(change.source!.id))
  assert.equal(hit.source?.value,1)
  assert.equal(change.source?.value,4)
  assert.match(change.title,/湖田农产也在等/)
  db.close()
})



test('运营指标的两期出处、行业观察线、县域分支相互独立，零基数不显示伪增速',()=>{
  const {db,apply,stats,book}=scenario()
  const start=signals(stats())
  assert.equal(start.readings[0].value,'+18%')
  const mix=start.readings[1]
  assert.equal(mix.line,'下降 8 个百分点')
  assert.equal(mix.alert,true)
  assert.deepEqual(mix.refs.map(k=>book().facts.find(f=>f.id===k)?.value),[57,49])
  assert.equal(start.readings[2].rule,65)
  assert.equal(start.readings[3].rule,75)
  const cold=signals(assess(book(),'cold'))
  assert.equal(cold.d.kind,start.d.kind)
  assert.equal(cold.readings[2].alert,true)
  assert.equal(cold.readings[1].alert,false)
  apply({type:'record',items:[value('stat-pack','share',59),value('stat-pack','operating',65)]})
  assert.match(signals(stats()).header,/同步上升/)
  assert.equal(signals(stats()).readings[2].alert,false)
  assert.equal(signals(stats()).d.kind,start.d.kind)
  apply({type:'record',items:[value('stat-pack','outputBefore',0)]})
  const zero=signals(stats()).readings[0]
  assert.equal(zero.value,'待核')
  assert.match(zero.expression,/为零/)
  db.close()
})



test('合格试单降低当前处置优先级，换序保留试单前的原始快照，迟交与超支不降序',async()=>{
  const {council}=await import('../shared/council.ts')
  for(const [days,pass,cost,ok] of [[6,3,2.1,true],[9,3,2,false],[6,3,3,false],[6,2,1.9,false]] as const){
    const {db,report,book}=scenario()
    const start=council(book())
    assert.deepEqual(start.order,['pack','cold','tool'])
    assert.equal(start.moved,false)
    report({count:3,days,pass,cost,summary:'同一工艺'})
    const result=council(book())
    assert.equal(result.moved,ok)
    assert.equal(result.order[0],ok?'cold':'pack')
    if(ok){
      assert.deepEqual(result.was,start.order)
      assert.equal(result.trial?.outcome?.days,6)
      assert.equal(result.before?.get('pack')?.wait,16.5)
      assert.match(result.moveNote,/16\.5 天变为 6 天/)
      assert.ok(result.rows[0].next.investigation?.id==='grid')
      assert.equal(council(book(),['pack','tool']).moved,false)
    }
    db.close()
  }
})

