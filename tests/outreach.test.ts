import test from 'node:test'
import {strict as assert} from 'node:assert'
import {seed} from '../server/seed.ts'
import {assess} from '../shared/analysis.ts'
import {localPlan,localAnswer,runTools} from '../shared/agent.ts'
import {outreach} from '../shared/outreach.ts'
import {makeDraft} from '../shared/extract.ts'
import {execute} from '../server/commands.ts'

test('即便含优先、下一步，询问联系人亦按对接对象处理',()=>{
  const b=seed()
  for(const q of ['五轴加工项目去哪里找？优先和谁谈什么？','精密加工下一步该联系谁','五轴加工先谈谁','想找五轴加工，约哪家？','精密加工有哪些对接对象？']){
    const {plan}=localPlan(b,q)
    assert.equal(plan.intent,'target',q)
    assert.equal(plan.sid,'tool')
    const text=localAnswer(b,plan,q,runTools(b,plan,q))
    assert.match(text,/襄阳高新区.*云岑精工.*杨总/)
  }
  assert.equal(localPlan(b,'全县优先做什么？').plan.intent,'compare')
})
test('订单与承接证据改变下一位联系人，外部生产线只测可谈边界',()=>{
  const b=seed()
  const contacts=()=>outreach(assess(b,'pack'))
  assert.equal(contacts()[0].o.name,'禾川食品')
  assert.match(contacts()[0].question,/2,400/)
  const items=([['open',600],['bound',1800],['lead',21],['goal',7]] as const).map(([k,v])=>makeDraft(b,'hechuan',k,{metric:k,value:v,quote:'企业测试口径'},true))
  execute(b,{type:'record',items})
  const next=contacts()
  assert.equal(next[0].o.name,'汇彩包装')
  assert.match(next[0].question,/36.*3.*7/)
  const external=next.find(v=>v.o.id==='jiang')!
  assert.equal(external.blocked,true)
  assert.match(external.question,/4,285/)
  assert.equal(b.actions[0].status,'withdrawn')
  execute(b,{type:'record',items:[{...makeDraft(b,'huicai','slots',{metric:'slots',value:24,quote:'下月仅可排二十四小时'}),trust:'verified'}]})
  assert.match(contacts()[0].question,/机时还差 12 小时/)
  const cold=outreach(assess(b,'cold'))
  assert.equal(cold[0].o.id,'park-cold')
  assert.match(cold[0].question,/550/)
  const phased=outreach(assess(b,'cold',{needPower:700}))
  assert.equal(phased[0].o.id,'frost')
  assert.equal(outreach(assess(b,'cold'))[0].o.id,'park-cold')
})
