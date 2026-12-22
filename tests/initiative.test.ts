import {test} from 'node:test'
import assert from 'node:assert/strict'
import {initiative} from '../shared/initiative.ts'
import {seed} from '../server/seed.ts'
import {execute} from '../server/commands.ts'
import {assess} from '../shared/analysis.ts'
import {interviewNotes,makeDraft} from '../shared/extract.ts'
import {survey} from '../shared/survey.ts'
import {prompts,replies} from '../shared/story.ts'

test('第二份首检反馈构成共性，错峰入库是一份反例，两项原研判和见面安排不变',()=>{
  for(const [sid,org,n] of [['cold','lake',4],['tool','chi',3]] as const){
    const b=seed()
    const a=assess(b,sid)
    const q=initiative(a)
    assert.equal(q.probe!.id,org)
    assert.equal(q.existing?.id,sid==='cold'?'grid':'visit')
    const plan=survey(a,q.probe!,q.question)
    assert.equal(plan.initial,n)
    assert.equal(plan.story,true)
    const lines=[{id:'one',offset:0,kind:'recorded' as const,clip:'ask'+n,speaker:'officer' as const,text:prompts[n]},
      {id:'two',offset:6,kind:'recorded' as const,clip:'say'+n,speaker:'company' as const,text:replies[n]}]
    const items=interviewNotes(lines,a.s).map(x=>makeDraft(b,org,x.metric,x,true))
    assert.equal(items.length,2)
    const original=structuredClone(b.inquiries)
    const actions=structuredClone(b.actions)
    execute(b,{type:'record',items,call:{org,duration:13,lines}})
    const after=assess(b,sid)
    const picked=initiative(after)
    assert.equal(picked.probe,undefined)
    assert.equal(picked.kind,sid==='tool'?'pilot':'verify')
    assert.equal(after.slow.length,sid==='tool'?2:1)
    assert.equal(after.waits.length,2)
    assert.equal(after.load,a.load)
    assert.deepEqual(b.inquiries,original)
    assert.deepEqual(b.actions,actions)
    assert.equal(survey(after,q.probe!,q.question).story,false)
  }
})
test('相同的两家企业里，一家确认缩短等待后，只继续追查另一家',()=>{
  const b=seed()
  const a=assess(b,'pack')
  assert.equal(initiative(a).missing,1)
  assert.equal(initiative(a).candidate,true)
  execute(b,{type:'record',items:[makeDraft(b,'rice','lead',{metric:'lead',value:5,quote:'最近五天拿到样。'})]})
  const p=assess(b,'pack')
  assert.equal(p.slow.length,1)
  assert.equal(initiative(p).probe?.id,'hechuan')
  assert.equal(initiative(p).candidate,false)
})
