import {test} from 'node:test'
import assert from 'node:assert/strict'
import type {Dialogue} from '../shared/types.ts'
import {assess} from '../shared/analysis.ts'
import {interviewNotes,makeDraft,takeNotes} from '../shared/extract.ts'
import {survey} from '../shared/survey.ts'
import {seed} from '../server/seed.ts'
import {prompts,replies} from '../shared/story.ts'
import {id} from '../shared/format.ts'

const b=seed(),a=assess(b,'pack')
const hc=a.orgs.find(o=>o.id==='hechuan')!
const plan=survey(a,hc)
const line=(text:string,officer=false,cut=false):Dialogue=>({id:id(),speaker:officer?'officer':'company',offset:1,kind:'live',text,cut})
const answer=(txt:string)=>[line(plan.opening,true),line(txt)]
const values=(lines:Dialogue[])=>Object.fromEntries(interviewNotes(lines,a.s).map(n=>[n.metric,n.value]))
test('模型自然表达可以调换顺序，问句数字不进入事实',()=>{
  for(const text of [
    replies[0],
    '能转六百吨，另外一千八百吨是客户指定外地原厂，不允许更换。',
    '一千八百吨得找原厂，能转回来的就六百吨。',
    '六百吨，剩下 1,800 吨客户不让换。',
    '自有品牌是600吨，还有1800吨是固定供货。'
  ])assert.deepEqual(values(answer(text)),{open:600,bound:1800},text)
  assert.deepEqual(values([line('两千四百吨全转吗？',true),line('转回本地九百吨。',false,true)]),{})
  assert.deepEqual(values(answer('不是五百吨，现在能转六百吨。')),{open:600})
  assert.deepEqual(values(answer('还不确定能转多少。')),{})
  assert.deepEqual(values(answer('如果能转到本地八百吨就好了。')),{})
  assert.deepEqual(values(answer('一吨也转不了。')),{open:0})
})
test('只追问真正缺少的信息，越界数字先查范围',()=>{
  assert.equal(plan.opening,prompts[0])
  assert.ok(plan.follow(answer(replies[0])).next?.text.includes('六百吨'))
  assert.equal(plan.follow(answer('其实可以转两千吨，四百吨是客户指定的。')).next?.text.includes('2,000'),true)
  assert.match(plan.follow(answer('可转七百吨，客户指定一千八百吨。')).next!.text,/再帮我核对/)
  assert.match(plan.follow(answer('一吨也转不了。')).next!.text,/主要是/)
  assert.equal(plan.follow(answer('还不清楚，回去核实。')).next,undefined)
  const partial=[...answer(replies[0]),line(prompts[1],true),line('现在打样要等三周。')]
  assert.equal(plan.follow(partial).next?.title,'期望交期')
  const complete=partial.concat(line('您希望几天内完成？',true),line('一周就好。'))
  assert.deepEqual(values(complete),{open:600,bound:1800,lead:21,goal:7})
  assert.equal(plan.follow(complete).next,undefined)
  assert.deepEqual(plan.follow(complete).choices.map(q=>q.title),['试单意愿'])
  assert.deepEqual(values(answer('目前要三周，希望一周内交样。')),{lead:21,goal:7})
  assert.deepEqual(values(answer('目前打样能在七天内完成。')),{lead:7})
  assert.deepEqual(values([...answer(replies[0]),line(prompts[1],true),line(replies[1]),line(prompts[2],true),line(replies[2])]),{open:600,bound:1800,lead:21,goal:7,demand:replies[2]})
  const cut=[line(prompts[0],true),line('能转六百吨，另外一千…',false,true),line(prompts[2],true),line('愿意拿三笔小单一起试，先验收样品再谈长期采购。')]
  assert.equal(plan.follow(cut).choices.filter(x=>/转单量/.test(x.title)).length,1)
  assert.deepEqual(Object.keys(values(cut)),['demand'])
})
test('增容未批不视为可供电力，原已核记录默认并列',()=>{
  const cold=assess(b,'cold')
  const list=takeNotes('现有八百五十千伏安，申请增容一千千伏安还没批。',cold.s)
  assert.deepEqual(list.map(x=>[x.metric,x.value]),[['power',850]])
  assert.equal(takeNotes('申请增加500千伏安，时间还没定。',cold.s).length,0)
  const item=makeDraft(b,cold.park!.id,'power',{metric:'power',value:700,quote:'现在可用七百千伏安'},true)
  assert.equal(item.resolution,'alongside')
})


test('单月、单笔和前一年的回答不进入年度意向，追问后只取澄清的数量',()=>{
  for(const text of ['上个月能转两百吨，另外四十吨是客户指定。','这单能给本地二百吨。','每月能给两百吨。','能转200吨/月。','去年能转两百吨。','我说的是今年可以转两百吨。','上季度能给本地200吨。','旺季能转200吨。']){
    const pending=answer(text)
    assert.deepEqual(values(pending),{},text)
    const next=plan.follow(pending).next
    assert.equal(next?.title,'年度口径',text)
    assert.match(next!.text,/未来一年/)
    const known=[...pending,line(next!.text,true),line('全年可转两千吨，四百吨是客户指定的。')]
    assert.deepEqual(values(known),{open:2000,bound:400},text)
    assert.match(plan.follow(known).next!.text,/2,000/)
  }
  assert.deepEqual(values(answer('去年外协两千四百吨，明年能转回本地六百吨，另外一千八百吨客户指定。')),{gross:2400,open:600,bound:1800})
  assert.deepEqual(values(answer('上个月能转200吨，按未来十二个月能转2000吨，指定400吨。')),{open:2000,bound:400})
  const corrected=[...answer('能转二百吨，另外一百吨客户指定。'),line('交期呢？',true),line('刚才说的是上个月的。')]
  assert.deepEqual(values(corrected),{})
  assert.equal(plan.follow(corrected).next?.title,'年度口径')
  assert.deepEqual(values([...corrected,line('未来一年呢？',true),line('全年能给两千吨。')]),{open:2000})
  assert.deepEqual(values(answer('未来十二个月能给本地一千吨。')),{open:1000})
  assert.deepEqual(values(answer('这批一吨也转不了。')),{})
  assert.deepEqual(values(answer('一年能转2000吨，单月还不确定。')),{open:2000})
})
