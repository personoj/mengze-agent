import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {seed} from '../server/seed.ts'
import {execute} from '../server/commands.ts'
import {makeDraft} from '../shared/extract.ts'
import {assess} from '../shared/analysis.ts'
import {advise} from '../server/deepseek.ts'
import {recalledRates,matchHistory} from '../shared/lookback.ts'
import {reviewAnswer} from '../shared/audit.ts'
import {localAnswer,localPlan,runTools} from '../shared/agent.ts'

function confirmed(){
  const b=seed()
  const quote='年可转 600 吨，另有 1800 吨客户指定。'
  const items=([['open',600],['bound',1800],['lead',21],['goal',7]] as const).map(([metric,value])=>makeDraft(b,'hechuan',metric,{metric,value,quote},true))
  execute(b,{type:'record',items})
  return b
}
test('回问当时的八成保留正式旧版计算、依据与撤回事项，自动回到原研判',async()=>{
 const b=confirmed()
 const q=b.inquiries.find(q=>q.sid==='pack')!
 const versions=structuredClone(q.versions)
 assert.deepEqual(recalledRates('八成降为百分之五十，七成门槛'),[50,80,70])
 for(const question of ['原来那八成怎么算的？','当初的80%订单覆盖率哪来的？','上次为什么撤回约谈？','禾川回访后为什么从八成掉到五成？']){
    assert.equal(matchHistory(b,question),'pack')
    const r=await advise(b,{book:b.id,rev:b.rev,question,local:true},()=>{})
    assert(!r.unknown)
    assert.equal(r.inquiry,q.id)
    const turn=q.turns.at(-1)!
    const pair=turn.tools.find(t=>t.pair)?.pair
    assert.equal(pair?.baseline.volume,4800)
    assert.equal(pair?.latest.volume,3000)
    assert.equal(pair?.action,'meeting')
    assert.equal(pair?.baseline.id,versions[0].id)
    assert.match(pair!.holding,/厂房与电力/)
    assert.match(turn.answer,/原约谈已撤回/)
    assert.equal(turn.plan?.gate,undefined)
    assert.equal(turn.plan?.open,undefined)
    assert.equal(reviewAnswer(b,turn.plan!,'此前订单覆盖率为80%，现在订单覆盖率为50%。'),undefined)
    assert(reviewAnswer(b,turn.plan!,'按现状测算，订单覆盖率为80%。'))
 }
 assert.deepEqual(q.versions,versions)
 assert.equal(b.inquiries.length,3)
})
test('门槛来自对应项目，只能用已核凭证解释实际采购。未知产业不因有八成字眼而混入历史',()=>{
 const b=confirmed()
 const q='江城彩印的 70% 门槛是研究报告的标准吗？'
 const p=localPlan(b,q).plan
 const tools=runTools(b,p,q)
 const line=localAnswer(b,p,q,tools)
 assert.equal(p.gate,undefined)
 assert.match(line,/项目建议书与访谈/)
 assert.match(line,/4,200/)
 assert.match(line,/不参与县域分型/)
 const a=assess(b,'pack')
 assert.ok(tools.some(t=>t.refs.includes(a.gate.fact!.id)))
 const asks='三家企业都在抱怨什么？'
 const plan=localPlan(b,asks)
 assert(!plan.unmatched)
 assert.match(localAnswer(b,plan.plan,asks,runTools(b,plan.plan,asks)),/禾川食品.*泽丰米业.*汀兰食品/)
 const other=localPlan(b,'市里的机器人项目原来那八成是怎么算的？')
 assert(other.unmatched)
})
