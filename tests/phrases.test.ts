import {test} from 'node:test'
import {strict as assert} from 'node:assert'
import {speechMap,timingFor} from '../shared/phrases.ts'

test('波形上的先后顺序来自本句原话，安静段只占少量语速权重',()=>{
  const peaks=Array.from({length:100},(_,i)=>i<12||i>28&&i<49||i>90?0:.75)
  const speech=speechMap(peaks)
  assert.ok((speech[47]-speech[30])<.02)
  const original='另外一千八百吨是指定厂，余下的六百吨能转。'
  const bound=timingFor(original,{start:2,end:7},speech)
  const open=timingFor(original,{start:15,end:18},speech)
  assert.ok(bound.from>.12&&bound.to<open.from&&open.to<.93)
  const swapped='能转六百吨，另外一千八百吨是指定厂。'
  const first=timingFor(swapped,{start:2,end:5},speech)
  const second=timingFor(swapped,{start:8,end:13},speech)
  assert.ok(first.to<second.from)
  assert.deepEqual(timingFor('2400吨',{start:0,end:5}),{from:0,to:1})
})
