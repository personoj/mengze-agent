import {assess,priority,type Assessment} from './analysis.ts'
import {num} from './format.ts'
import type {Book,Inquiry,Industry,Intent} from './types.ts'

export type Starter={s:Industry,label:string,question:string,intent:Intent}
export const countyQuestion='从各产业的项目和试点反馈看，全县下一阶段优先抓哪些事？'

/** Short prompts suggested by today's evidence. Suggestions contain questions,
 * never inferred facts or instructions to adopt a decision. */
function menu(a:Assessment){
  const {s,lead,purchase:p}=a
  const project=lead?.name||s.line
  const ask=(intent:Intent,label:string,question:string):Starter=>({intent,label,question,s})
  const contact=ask('target','找对接人',s.line+'去哪找、找谁谈？')
  const access=ask('host','查承接条件','园区能接住'+project+'吗？')
  const review=ask('fit','看订单',s.line+'有足够的本地订单吗？')
  const missing=a.pending[0]??a.rows.find(r=>r.missing)
  const check=ask('verify','补关键证据',missing?missing.org.name+'转单，先核实什么？':project+'最缺哪条证据，该怎么问？')
  const route=ask('path','比三条路',s.name+'先招商、技改还是共享？')
  const outcome=ask('path','追踪试单',p?(p.n==null?p.org.name+'试单后下单了吗？':p.n===0?p.org.name+'试单后没下单，还要查什么？':p.org.name+'复购了吗，交付如何？'):s.name+'试单后，应该怎样判断交付有没有改善？')
  const guess=a.cap!=null&&a.cap>1?ask('fit','换个条件','如果'+s.line+'年产能降到 '+num(Math.max(1,Math.floor(a.cap*.75)))+' '+s.unit+'，还值得谈吗？'):review
  const primary=a.pilot||a.result?outcome:a.blocked.length?access:missing?check:a.bottleneck?route:a.verdict==='meet'?contact:review
  return {primary,access,contact,review,check,route,outcome,guess}
}
export function starters(b:Book,sid?:string,parent?:Inquiry):Starter[]{
  const list=b.sectors.filter(s=>!sid||s.id===sid).map(s=>assess(b,s.id))
  if(!list.length)return []
  if(list.length===1){
    const v=list[0],m=menu(v)
    const recent=parent?.turns.at(-1)?.plan?.intent??parent?.plan.intent
    const options=[m.primary,m.check,m.access,m.contact,m.route,m.guess]
    if(parent&&(v.purchase||v.result))options.unshift(m.outcome)
    if(parent&&v.cap&&recent!=='fit')options.splice(2,0,m.guess)
    return options.filter((x,i,all)=>all.indexOf(x)===i&&(!parent||x.intent!==recent)).slice(0,3)
  }
  // Surface a different question in each industry. When many industries are
  // available, include the most urgent open problem as well as distinct intents.
  const seq=list.sort((x,y)=>priority(y).score-priority(x).score).map(v=>menu(v).primary)
  const selected=[seq[0]]
  for(const item of seq)if(!selected.some(it=>it.intent===item.intent)&&selected.length<3)selected.push(item)
  for(const item of seq)if(!selected.includes(item)&&selected.length<3)selected.push(item)
  const order:Intent[]=['host','target','path','verify','fit','subject','general','compare']
  return selected.sort((a,b)=>order.indexOf(a.intent)-order.indexOf(b.intent))
}
