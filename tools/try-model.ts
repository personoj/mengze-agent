import { seed } from '../server/seed.ts'
import { advise,extract } from '../server/deepseek.ts'
const b=seed()
for(const question of process.argv.slice(2)){
  const t=Date.now()
  if(question.startsWith('摘录')){
    const data=await extract(b,{book:b.id,rev:b.rev,org:'hechuan',body:question,call:false})
    console.log('extract',data.model,data.items.map(i=>[i.metric,i.value]));continue
  }
  const r=await advise(b,{book:b.id,rev:b.rev,question},e=>{if(e.phase==='fallback')console.log(e.text)})
  if(r.unknown){console.log('unknown',question);continue}
  const turn=b.inquiries.find(i=>i.id===r.inquiry)?.turns.at(-1)!
  console.log(Date.now()-t,turn.routeModel,turn.model,turn.plan?.intent,turn.plan?.sid,turn.plan?.tools)
  console.log(turn.answer)
}
