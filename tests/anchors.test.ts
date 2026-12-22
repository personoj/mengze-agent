import {test} from 'node:test'
import assert from 'node:assert/strict'
import {anchors} from '../shared/anchors.ts'
import {presets} from '../shared/catalog.ts'
import {takeNotes} from '../shared/extract.ts'
test('数字只在摘录对应的原文着色，支持汉字、周、千分位与行业单位',()=>{
  const text='上次 21 天。年外协共 2,400 吨，其中客户指定一千八百吨，明年能转本地六百吨。本期打样要等 21 天，希望一周内交样。'
  const items=takeNotes(text,presets[0]).map(it=>it.metric==='lead'?{...it,quote:'本期打样要等 21 天'}:it)
  const marks=anchors(text,items,presets[0])
  assert.deepEqual(marks.map(a=>text.slice(a.start,a.end)),['2,400 吨','一千八百吨','六百吨','21 天','一周'])
  assert.equal(marks[3].start,text.lastIndexOf('21 天'))
  const quote='园区可用电力为1200千伏安，试单预算6万元。'
  const b=anchors(quote,[{metric:'power',value:1200,quote},{metric:'trialCost',value:6,quote}],presets[0])
  assert.deepEqual(b.map(a=>quote.slice(a.start,a.end)),['1200千伏安','6万元'])
  assert.equal(takeNotes('本地可转1.3 万件。',presets[2])[0].value,13000)
  const sheet='2025年合计四万件，下季度 1.3 万件。'
  const c=anchors(sheet,[{metric:'gross',value:40000,quote:sheet},{metric:'open',value:13000,quote:sheet},{metric:'goal',value:2025,quote:sheet}],presets[2])
  assert.deepEqual(c.map(a=>sheet.slice(a.start,a.end)),['四万件','1.3 万件'])
})
