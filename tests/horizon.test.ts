import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {assess} from '../shared/analysis.ts'
import {milestones,outlook} from '../shared/horizon.ts'
import {seed} from '../server/seed.ts'
import {execute} from '../server/commands.ts'
import {makeDraft} from '../shared/extract.ts'

test('预计周期只比较各自节点，拖到试产日期也不能代替订单判断',()=>{
 const b=seed(),s='pack'
 execute(b,{type:'record',items:([['open',600],['bound',1800],['lead',21],['goal',7]] as const).map(([m,v])=>makeDraft(b,'hechuan',m,{metric:m,value:v,quote:'演练记录'}))})
 const a=assess(b,s),m=milestones(a)
 const ready=(n:number)=>m.filter(p=>outlook(p,n).ready).map(x=>x.key)
 assert.deepEqual(m.map(p=>p.days),[7,90,270])
 assert.deepEqual(ready(6),[])
 assert.deepEqual(ready(7),['pilot'])
 assert.deepEqual(ready(89),['pilot'])
 assert.deepEqual(ready(90),['pilot','upgrade'])
 assert.deepEqual(ready(270),['pilot','upgrade','meet'])
 assert.equal(m[2].trigger,'contact')
 assert.match(m[2].action,/分期/)
 assert.equal(b.actions[0].status,'withdrawn')
 assert.deepEqual(ready(30),['pilot'])
})
test('更换周期后重排，缺项不补造期限，当地已有约见优先查原单',()=>{
 const b=seed()
 const m=milestones(assess(b,'tool'))
 assert.equal(m.find(p=>p.key==='meet')?.existing,'visit')
 b.facts=b.facts.filter(f=>f.sid!=='pack'||f.metric!=='trialDays')
 execute(b,{type:'record',items:[makeDraft(b,'jiang','newDays',{metric:'newDays',value:65,quote:'预计六十五天可试产。'})]})
 const sorted=milestones(assess(b,'pack'))
 assert.deepEqual(sorted.map(p=>p.key),['meet','upgrade','pilot'])
 assert.equal(outlook(sorted[2],999).ready,false)
 assert.equal(sorted[2].trigger,'verify')
})
