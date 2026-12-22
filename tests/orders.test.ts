import test from 'node:test'
import {strict as assert} from 'node:assert'
import {Store} from '../server/store.ts'
import {assess,priority} from '../shared/analysis.ts'
import {reviewAnswer} from '../shared/audit.ts'
import {chronicle} from '../shared/memory.ts'
import {localAnswer,localPlan,runTools} from '../shared/agent.ts'
import {changes} from '../shared/schema.ts'
import {interviewNotes,makeDraft} from '../shared/extract.ts'
import {plus,today} from '../shared/format.ts'
import {taskDraft,purchaseDraft} from '../src/plans.ts'
import type {OrderReview,Metric} from '../shared/types.ts'

function scenario(start=60){
  const db=new Store(':memory:')
  let b=db.state()
  const update=(c:unknown)=>{b=db.change(b.id,b.rev,changes.parse(c))}
  const assessNow=()=>assess(b,'pack')
  const items=([['open',600],['bound',1800],['lead',21],['goal',7]] as [Metric,number][]).map(([metric,value])=>makeDraft(b,'hechuan',metric,{metric,value,quote:'采购负责人提供的演练口径。'},true))
  update({type:'record',items})
  const participants=assessNow().slow.map(r=>r.org.id)
  const q=b.inquiries[0]
  update({...taskDraft(b,assessNow(),'pilot',q),participants})
  update({type:'finish',action:b.actions.at(-1)!.id,result:{cost:2.1,summary:'验收3批',deliveries:participants.map((org,i)=>({org,days:6+i%2,passed:true,note:'按时签样'}))}})
  update(purchaseDraft(b,assessNow(),q))
  const id=b.actions.at(-1)!.id
  const receipt=makeDraft(b,'hechuan','landed',{metric:'landed',value:start,quote:'已核首笔采购'})
  update({type:'record',task:id,items:[{...receipt,source:'MZ-061',days:0,origin:'项目记录',trust:'verified'}]})
  const draft=()=>purchaseDraft(b,assessNow(),q,true)!
  const propose=()=>update(draft())
  const finish=(t:OrderReview)=>update({type:'finish',action:b.actions.at(-1)!.id,result:{summary:'已查',transaction:t}})
  return {db,book:()=>b,assessNow,update,draft,propose,finish}
}
const second:OrderReview={day:today(),quantity:90,source:'MZ-062',note:'本地采购签收核对',agreed:10,received:9,peak:true}
test('采购、签收与年意向单独存证，不能把单张凭证或首单再次累计',()=>{
  const {db,book,assessNow,propose,finish}=scenario()
  const version=book().inquiries[0].versions.at(-1)!.id
  propose()
  assert.throws(propose,/已有/)
  assert.throws(()=>finish({...second,source:'MZ -061'}),/重复累计/)
  assert.throws(()=>finish({...second,day:plus(today(),-1)}),/不能早于/)
  assert.throws(()=>finish({...second,received:undefined}))
  finish(second)
  const a=assessNow(),orders=a.purchase!.orders!
  assert.equal(a.study.kind,'依附型')
  assert.equal(a.load,50)
  assert.equal(a.impact?.goal,7)
  assert.equal(a.purchase?.n,60)
  assert.equal(orders.start,60)
  assert.equal(orders.addition,90)
  assert.equal(orders.sum,150)
  assert.equal(orders.count,2)
  assert.equal(orders.stage,'stayed')
  assert.equal(orders.who.name,'泽丰米业')
  assert.equal(book().inquiries[0].versions.at(-1)?.id,version)
  assert.equal(priority(a).rank,1)
  assert.equal(chronicle(book(),'pack',book().inquiries[0]).story.at(-1)?.kind,'consignment')
  const plan=book().inquiries[0].plan
  assert.ok(reviewAnswer(book(),plan,'这 150 吨是两笔采购，属单笔已签收大货。'))
  assert.ok(reviewAnswer(book(),plan,'共 150 吨，150 吨全部签收。'))
  assert.ok(!reviewAnswer(book(),plan,'首笔下单 60 吨，另有一笔 90 吨签收，采购累计 150 吨。'))
  propose()
  assert.throws(()=>finish(second),/重复累计/)
  finish({...second,quantity:35,source:'MZ-063',received:16})
  const more=assessNow()
  assert.equal(more.purchase?.orders?.sum,185)
  assert.equal(more.purchase?.orders?.gap,6)
  assert.equal(more.purchase?.orders?.who.name,'汇彩包装')
  assert.equal(priority(more).rank,5)
  assert.equal(more.load,50)
  db.close()
})
test('核实本次没有新单，首笔采购仍保留。首轮没买、第二轮才下单时不可称作复购',()=>{
  for(const prior of [60,0]){
    const {db,assessNow,finish,propose}=scenario(prior)
    propose()
    finish(prior?{quantity:0,day:today(),peak:true,source:'复核台账 A',note:'报价较高'}:second)
    const now=assessNow().purchase!.orders!
    assert.equal(now.stage,prior?'none':'new')
    assert.equal(now.count,1)
    assert.equal(now.sum,prior||90)
    assert.match(now.next,prior?/同等规格/:/第一笔采购/)
    db.close()
  }
})
test('本地问答可核查旺季订单，与首单和年意向分列',()=>{
  const {db,book,propose,finish}=scenario()
  propose();finish(second)
  const question='禾川食品旺季复购了吗？采购了多少，交付是否按期？'
  const result=localPlan(book(),question)
  const answer=localAnswer(book(),result.plan,question,runTools(book(),result.plan,question))
  assert.match(answer,/90\s*吨/)
  assert.match(answer,/150\s*吨/)
  assert.match(answer,/9\s*天/)
  db.close()
})


test('另一家企业的大货反馈按原话记录，报告、价格、已采购和未知分别触发不同核查',()=>{
  for(const [words,key] of [
    ['还没下大货，客户要做供应商准入，汇彩还缺检测报告。','entry'],
    ['还没下单，因为本地报价高。','cost'],
    ['上周已经下了 120 吨大货，签收花了 14 天。','receipt'],
    ['要找同事问清楚。','reason'],
  ] as const){
    const {db,assessNow,finish,propose,book,update}=scenario()
    propose()
    finish(second)
    const s=assessNow().s
    const result=interviewNotes([
      {id:'q',speaker:'officer',kind:'typed',text:'之前打样，现在下过大货订单吗？',offset:0},
      {id:'r',speaker:'company',kind:'typed',text:words,offset:2},
    ],s)
    assert.deepEqual(result.map(x=>x.metric),['bulk'])
    update({type:'record',items:[makeDraft(book(),'rice','bulk',result[0],true)]})
    const a=assessNow(),order=a.purchase!.orders!
    assert.equal(order.cross?.group,key)
    assert.equal(order.sum,150)
    assert.equal(a.get(order.who,'lead').n,17)
    assert.equal(a.load,50)
    assert.equal(priority(a).rank,2)
    const ask=purchaseDraft(book(),a,book().inquiries[0])!
    assert.equal(ask.kind,'verify')
    assert.equal(ask.org,'rice')
    assert.ok(ask.refs.includes(order.cross!.f.id))
    update(ask)
    assert.equal(assessNow().purchase!.orders!.cross!.proof?.status,'open')
    update({type:'finish',action:book().actions.at(-1)!.id,result:{summary:'核对完成，尚未补充采购单'}})
    assert.equal(assessNow().purchase!.orders!.cross!.closed,true)
    assert.equal(assessNow().purchase!.orders!.sum,150)
    db.close()
  }
})
