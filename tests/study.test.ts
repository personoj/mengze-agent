import {test} from 'node:test'
import assert from 'node:assert/strict'
import { classify,missingStudy,demoStudies } from '../shared/study.ts'
import { seed } from '../server/seed.ts'
import { execute } from '../server/commands.ts'
import { assess,diagnose } from '../shared/analysis.ts'
const base={...missingStudy,firmStart:100,firmEnd:125,gdpStart:300,gdpEnd:375,flowMean:88}
test('式 7-3 扩张分支使用单位企业产出的年均对数变化，零值走依附型',()=>{
  const exact=classify(base)
  assert.equal(exact.kind,'依附型')
  assert.equal(exact.capacity,0)
  assert.equal(exact.factor,'ability')
  assert.ok(Math.abs(exact.growth!-Math.log(1.25)/6*100)<1e-9)
  assert.equal(classify({...base,gdpEnd:374}).kind,'依附型')
  assert.equal(classify({...base,gdpEnd:376,flowMean:null}).kind,'共生型')
  assert.equal(classify({...base,gdpEnd:null}).kind,'待定')
  assert.equal(classify({...base,gdpStart:0}).kind,'待定')
})
test('式 7-3 企业数不增长时不以单位产出机械上升判共生',()=>{
  assert.equal(classify({...base,firmEnd:100}).kind,'过流型')
  const result=classify({...base,firmEnd:70,flowMean:.01,gdpEnd:440})
  assert.equal(result.kind,'过流型')
  assert.equal(result.capacity,null)
  assert.equal(classify({...base,firmEnd:70,flowMean:null}).kind,'待定')
  assert.equal(classify({...base,firmEnd:70,flowMean:0}).kind,'衰退型')
  assert.equal(classify({...base,firmEnd:100,flowMean:-1,gdpEnd:null}).kind,'衰退型')
  assert.equal(classify({...base,firmEnd:null}).kind,'待定')
  assert.equal(classify({...base,firmStart:0}).kind,'待定')
})
test('同县三个产业共享一次分型，各自跟踪运营问题。换样本不污染招商记录',()=>{
  const b=seed()
  assert.deepEqual(demoStudies.map(x=>classify(x.data).kind),['依附型','共生型','过流型','衰退型'])
  const original=structuredClone(b.inquiries)
  execute(b,{type:'study',study:demoStudies[2].data})
  for(const s of b.sectors)assert.equal(diagnose(assess(b,s.id)).kind,'过流型')
  assert.deepEqual(b.inquiries,original)
  assert.equal(b.studies!.length,2)
})


import {localPlan,localAnswer,runTools} from '../shared/agent.ts'
import {advise,resolvePlan} from '../server/deepseek.ts'
import {adjustedCounty,breakpoint} from '../shared/study-question.ts'
import type {Book,Plan} from '../shared/types.ts'

test('县域提问按本县统计独立计算，期末假设正确切换 GDP 和净流分支',()=>{
  const b=seed(),base=assess(b,'pack').study
  const ask=(q:string,basis?:Plan)=>{
    const lookup=localPlan(b,q,undefined,undefined,basis)
    assert.equal(lookup.plan.intent,'study',q)
    assert.equal(lookup.unmatched,false)
    const p=resolvePlan(b,lookup,{scope:'all',intent:'compare',tools:['排任务顺序']},q)!
    assert.equal(p.intent,'study')
    assert.ok(!p.compare)
    const r=runTools(b,p,q)
    assert.equal(r[0].name,'算县域分型')
    return {answer:localAnswer(b,p,q,r),p,d:adjustedCounty(base.data,p)}
  }
  assert.equal(breakpoint(base.data),200)
  const first=ask('打样太慢，就说明我们是依附型吗？')
  assert.match(first.answer,/不参与县域分型/)
  assert.match(first.answer,/1.76%/)
  const hi=ask('如果 2021 年 GDP 从180亿元增加到201亿元，云梦为什么是共生型？')
  assert.equal(hi.d.kind,'共生型')
  assert.equal(hi.p.countyTrial?.gdpEnd,201)
  assert.equal(ask('假设本县 GDP 改成两百亿元呢？').d.kind,'依附型')
  const positive=ask('如果规上企业数为80家、人口净流均值为+3，本县分型会变吗？')
  assert.equal(positive.d.kind,'过流型')
  assert.equal(positive.p.countyTrial?.flowMean,3)
  assert.equal(ask('如果规上企业只剩七十家，人口净流均值为负三十？').d.kind,'衰退型')
  const low=ask('如果期末规上企业数为80家，人口净流均值为0，初判会变吗？',hi.p)
  assert.equal(low.d.kind,'衰退型')
  assert.equal(low.d.capacity,null)
  assert.equal(low.p.countyTrial?.flowMean,0)
  assert.equal(assess(b,'pack').study.kind,'依附型')
  assert.equal(assess(b,'pack').load,80)
})
test('分界不能被显示精度影响。对缺少统计的档案只列出待补项',()=>{
  const initial={...base,gdpStart:92.36,firmStart:109,firmEnd:112}
  const threshold=breakpoint(initial)!
  assert.equal(classify({...initial,gdpEnd:threshold}).kind,'依附型')
  assert.equal(classify({...initial,gdpEnd:threshold+.00001}).kind,'共生型')
  assert.equal(classify({...initial,gdpEnd:threshold-.00001}).kind,'依附型')
  const b:Book={...seed(),studies:[]}
  const q='请看县域分型依据'
  const p=localPlan(b,q).plan
  assert.equal(p.intent,'study')
  assert.match(localAnswer(b,p,q,runTools(b,p,q)),/待定/)
})
test('县域研判、招商研判和临时测算分开留存，同一页的后续提问可回到档案原值',async()=>{
  const b=seed(),before=structuredClone(b.inquiries)
  const question='为什么云梦是依附型？'
  const actual=await advise(b,{book:b.id,rev:b.rev,question,local:true},()=>{})
  assert(!actual.unknown)
  const inquiry=actual.inquiry
  for(const [text,result] of [['如果 GDP 改成 214 亿元呢？','共生型'],['按档案原值重算','依附型']]){
    const r=await advise(b,{book:b.id,rev:b.rev,question:text,local:true,inquiry},()=>{})
    assert(!r.unknown)
    assert.equal(r.inquiry,inquiry)
    assert.ok(b.inquiries.at(-1)!.turns.at(-1)?.answer.includes(result))
  }
  const county=b.inquiries.at(-1)!
  assert.equal(county.turns.length,3)
  assert.equal(county.turns.at(-1)?.plan?.countyTrial,undefined)
  assert.deepEqual(before,b.inquiries.slice(0,-1))
  const firm=await advise(b,{book:b.id,rev:b.rev,question:'如果禾川食品能转 1,000 吨，还应该引进软包装线吗？',inquiry,local:true},()=>{})
  assert(!firm.unknown)
  assert.notEqual(firm.inquiry,inquiry)
  assert.equal(b.inquiries.at(-1)?.plan.open,1000)
  assert.equal(b.inquiries.at(-1)?.plan.countyTrial,undefined)
})



import {reviewAnswer} from '../shared/audit.ts'
import {traceCounty} from '../shared/study-question.ts'
test('当分型变化时也要检查下一项调查的方向',()=>{
  const b=seed()
  const p=localPlan(b,'如果期末GDP升到201亿元，县域分型会怎样？').plan
  const trace=traceCounty(b,p,assess(b,p.sid))
  assert.match(trace.shift,/原来先查本地配套与技能供给，试算后先查升级需求和园区容量/)
  assert.equal(reviewAnswer(b,p,'按期末 GDP 201 亿元试算，县域初判为共生型，改为先查升级与园区容量。'),undefined)
  assert.ok(reviewAnswer(b,p,'按期末 GDP 201 亿元试算，县域初判为共生型。核查方向不变，仍先查升级需求与园区容量。'))
})



test('口头条件可以只给方向，不虚构人口净流均值和下降后的企业总数',()=>{
 const b=seed(),base=assess(b,'pack').study.data
 const decide=(text:string,prior?:Plan)=>{
    const p=localPlan(b,text,undefined,undefined,prior).plan
    assert.equal(p.intent,'study')
    const d=adjustedCounty(base,p)
    const answer=localAnswer(b,p,text,runTools(b,p,text))
    assert(answer.includes(d.kind))
    return {p,d,answer}
 }
 const flat=decide('如果云梦规上企业数保持不变，人口净流均值为0，算什么类型？')
 assert.equal(flat.d.kind,'衰退型')
 assert.equal(flat.d.data.firmEnd,80)
 assert.equal(flat.d.data.flowMean,0)
 const down=decide('假设企业数未增长，人口净流为正，下一步先查什么？')
 assert.equal(down.d.kind,'过流型')
 assert.equal(down.d.data.firmEnd,null)
 assert.equal(down.d.data.flowMean,null)
 assert.equal(down.d.growth,null)
 const loss=decide('如果规上企业数未增长，人口净流均值非正，按式（7-3）先查什么？',down.p)
 assert.equal(loss.d.kind,'衰退型')
 assert.equal(loss.d.data.flowMean,null)
 const exact=decide('如果规上企业数是80，且人口净流是负数呢？')
 assert.equal(exact.d.kind,'衰退型')
 assert.equal(exact.d.data.firmEnd,80)
 const before=decide('如果云梦2021年GDP调到201呢？')
 assert.equal(before.d.kind,'共生型')
 const same=decide('假设 GDP 和企业数同比例增长，还算共生吗？')
 assert.equal(same.d.kind,'依附型')
 assert.equal(same.d.data.gdpEnd,200)
 assert.equal(base.gdpEnd,180)
 assert.equal(base.firmEnd,100)
})
