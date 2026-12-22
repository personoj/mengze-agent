import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Store } from '../server/store.ts'
import { assess, diagnose } from '../shared/analysis.ts'
import { seed } from '../server/seed.ts'
import { execute } from '../server/commands.ts'
import { changes } from '../shared/schema.ts'
import { id,today } from '../shared/format.ts'
import type { Draft } from '../shared/types.ts'

function sample(n:number,metric:Draft['metric']='open'):Draft{
  return {org:'hechuan',metric,value:n,trust:'reported',date:today(),days:90,origin:'语音回访',source:'周经理',scope:'明年',quote:metric==='open'?'明年能转六百吨':'七天交样',resolution:'replace'}
}
test('回访改变建议，外协总量与其他产业保留',()=>{
  const store=new Store(':memory:')
  const b=store.state(),p=assess(b,'pack')
  assert.equal(p.load,80);assert.equal(p.verdict,'prepare');assert.equal(p.pending[0].org.id,'hechuan')
  const command=changes.parse({type:'record',items:[sample(600),sample(21,'lead'),sample(7,'goal')],call:{org:'hechuan',inquiry:'pack-case',duration:18,lines:[{id:id(),speaker:'company',kind:'live',text:'明年能转六百吨，打样要二十一天，想压到七天。',offset:3}]}})
  const next=store.change(b.id,b.rev,command)
  const a=assess(next,'pack')
  assert.equal(a.load,50);assert.equal(a.verdict,'hold');assert.equal(a.deficit,1200);assert.equal(a.rows[0].gross.n,2400)
  assert.equal(next.interviews.length,1);assert.equal(next.inquiries[0].versions.length,2)
  assert.deepEqual(next.inquiries.slice(1),b.inquiries.slice(1))
  assert.equal(next.actions[0].status,'withdrawn')
  assert.equal(a.slow.length,3);assert.equal(a.waitAvg,18);assert.equal(diagnose(a).preferred,'pilot')
  assert.throws(()=>store.change(b.id,b.rev,command),/有更新/)
  store.close()
})
test('可逆转、冲突不相加、上限按方法切换',()=>{
  const b=seed()
  const rec=(r:Draft)=>execute(b,{type:'record',items:[r]})
  b.sectors[0].mode='confirmed'
  assert.equal(assess(b,'pack').verdict,'check')
  rec(sample(600));assert.equal(assess(b,'pack').verdict,'hold')
  rec({...sample(1900),resolution:'alongside'})
  const a=assess(b,'pack')
  assert.equal(a.verdict,'check');assert.equal(a.gaps[0].type,'冲突')
  rec({...sample(1900),trust:'verified'})
  assert.equal(assess(b,'pack').verdict,'meet')
  rec(sample(800,'bound'));assert.equal(assess(b,'pack').gaps[0].type,'口径不符')
})
test('三条产业按各自证据计算，不同反馈触发不同复盘',()=>{
  const b=seed()
  assert.equal(assess(b,'cold').blocked[0].rest,-550)
  assert.equal(assess(b,'tool').verdict,'meet')
  assert.equal(diagnose(assess(b,'pack')).kind,'依附型')
  assert.equal(diagnose(assess(b,'cold')).kind,'依附型')
  assert.equal(diagnose(assess(b,'cold')).operational,'投产留存')
  assert.equal(diagnose(assess(b,'tool')).kind,'依附型')
  for(const [days,pass,text] of [[5,3,'扩大'],[12,3,'排队'],[6,2,'未通过']] as const){
    const book=structuredClone(b)
    execute(book,{type:'action',sid:'pack',title:'三企试单',owner:'林',due:today(),kind:'pilot',note:'跟踪新周期',refs:[],target:7})
    execute(book,{type:'finish',action:book.actions.at(-1)!.id,result:{summary:'完成试单',days,count:3,pass}})
    assert.ok(diagnose(assess(book,'pack')).action.includes(text))
  }
})
