import assert from 'node:assert/strict'
import test from 'node:test'
import {resolvePlan} from '../server/deepseek.ts'
import {seed} from '../server/seed.ts'
import {localPlan} from '../shared/agent.ts'
import {starters,countyQuestion} from '../shared/questions.ts'

test('同一产业比较路径不扩大检索范围，全县问题保留跨产业排序',()=>{
  const b=seed()
  const compare={scope:'all',intent:'compare' as const,tools:['查本地记录' as const]}
  const params=['食品包装先招商、技改还是共享？','冷链先做技改还是新招一家？','精密加工如何做联合首检和共享？']
  params.forEach((question,i)=>{
    const local=localPlan(b,question)
    for(const scope of ['all',b.sectors[i].id]){
      const plan=resolvePlan(b,local,{...compare,scope},question)!
      assert.equal(plan.intent,'path')
      assert.equal(plan.sid,b.sectors[i].id)
      assert.ok(!plan.compare)
      assert.ok(plan.tools.includes('比较补链路径'))
    }
  })
  const global=resolvePlan(b,localPlan(b,countyQuestion),{scope:'pack',intent:'fit',tools:['算订单覆盖率']},countyQuestion)!
  assert.equal(global.intent,'compare')
  assert.equal(global.compare?.length,3)
  const pair='食品包装和冷链，眼下先解决哪一个？'
  assert.deepEqual(resolvePlan(b,localPlan(b,pair),compare,pair)?.compare,['pack','cold'])
})
test('首页与单产业提问从本地资料生成，可以独立路由',()=>{
  const b=seed()
  for(const sid of [undefined,'pack','tool','cold']){
    const items=starters(b,sid)
    assert.equal(items.length,3)
    for(const item of items){
      const {plan,unmatched}=localPlan(b,item.question,undefined,sid)
      assert.ok(!unmatched)
      assert.equal(plan.sid,item.s.id)
      assert.equal(plan.intent,item.intent)
    }
  }
  const q=b.inquiries[0]
  assert.equal(localPlan(b,'这个结论最怕哪条信息有误？',q).plan.intent,'verify')
  assert.equal(localPlan(b,'能否先让本地企业补上能力？',q).plan.intent,'path')
})
