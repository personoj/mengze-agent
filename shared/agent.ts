import type { Book, Fact, Id, Inquiry, Intent, Organization, Plan, SourceTool, ToolName } from './types.ts'
import { assess, diagnose, evidenceTag, priority } from './analysis.ts'
import type { Assessment } from './analysis.ts'
import { isStudyQuestion,countyConditions,traceCounty,replyCounty,inputWords } from './study-question.ts'
import { council,priorityRule } from './council.ts'
import { outreach } from './outreach.ts'
import { gateQuery,historyQuery,tradeQuery,matchHistory,referencesAnotherSubject,tracePrior,gateSource,waitingQuery,projected } from './lookback.ts'
import {allLocal,away,city,directionEvidence,findOrg,onFile,reading,routeLine,series} from './flows.ts'
import {assignmentLine,proposal} from './mandate.ts'
import {focusGoal,goals} from './planning.ts'
import { readAssumptions } from './assumptions.ts'
import { currentFacts, displayValue, expired, label, mmdd, num, pct, recordKind, unique, validNumber } from './format.ts'

export const intents:Record<Intent,string>={fit:'项目研判',host:'承接条件',target:'对接对象',path:'路径比较',verify:'核实线索',subject:'企业情况',compare:'产业优先级',study:'县域分型',general:'专题调查'}
export const tools:ToolName[]=['查本地记录','算订单覆盖率','核对园区余量','找对接对象','比较补链路径','查证据缺口','看产业联系','排任务顺序','算县域分型','回查历次研判','查流空间联系','查规划与任务']
const toolSets:Record<Intent,number[]>={
  fit:[0,1,2,3],host:[0,2,1],target:[0,3,1,2],path:[0,6,4,1],verify:[0,5],subject:[0],compare:[7,6,1,2,4],study:[8,6],general:[0,6,5],
}
export const baseTools=(i:Intent)=>toolSets[i].map(j=>tools[j])
export const isScenario=projected
export function scenarioWords(p:Partial<Plan>,a:Assessment){
  if(p.countyTrial)return inputWords(p)
  return [p.capacity!=null?'设计产能 '+num(p.capacity)+' '+a.s.unit:'',p.gate!=null?'约谈门槛 '+pct(p.gate):'',
    p.supplement!=null?'新买家年可转 '+num(p.supplement,3)+' '+a.s.unit:'',
    p.open!=null?(a.orgs.find(o=>o.id===p.org)?.name||'企业')+'可转 '+num(p.open)+' '+a.s.unit:'',
    ...Object.entries(p.transfers??{}).map(([id,value])=>(a.orgs.find(o=>o.id===id)?.name||'企业')+'可转 '+num(value)+' '+a.s.unit),
    p.gapPower!=null?'电力缺口 '+num(p.gapPower)+' kVA，按项目需求反推园区可用 '+num(p.supplyPower)+' kVA':p.supplyPower!=null?'园区可用电力 '+num(p.supplyPower)+' kVA':'',p.gapSpace!=null?'厂房缺口 '+num(p.gapSpace)+' ㎡，按项目需求反推可用 '+num(p.supplySpace)+' ㎡':p.supplySpace!=null?'园区可用厂房 '+num(p.supplySpace)+' ㎡':'',
    p.plusPower!=null?'园区增容 '+num(p.plusPower)+' kVA':'',p.plusSpace!=null?'释放厂房 '+num(p.plusSpace)+' ㎡':'',
    p.needPower!=null?'所需电力 '+num(p.needPower)+' kVA':'',p.needSpace!=null?'所需厂房 '+num(p.needSpace)+' ㎡':''].filter(Boolean).join('，')
}
function clean(s:string){return s.normalize('NFKC').replace(/\s/g,'').toLowerCase()}
function pairs(str:string){
  const terms=clean(str).match(/[\p{L}\p{N}]+/gu)??[]
  return unique(terms.flatMap(s=>s.length<2?[s]:Array.from({length:s.length-1},(_,i)=>s.slice(i,i+2))))
}
export function matchScore(query:string,text:string){
  if(!query.trim())return 0
  const haystack=clean(text)
  if(haystack.includes(clean(query)))return 100+query.length
  return pairs(query).filter(k=>haystack.includes(k)&&!['的','了','如何','是否','企业','怎么','产业','情况','我们','可以','哪些','什么','招商','项目','本地','应该','云梦','有没有','这家','这个','今年','考虑','投资'].includes(k)).length
}
export function matches(b:Book,question:string){
  const q=clean(question)
  return b.sectors.map(s=>{
    const organizations=b.orgs.filter(o=>o.sid===s.id)
    const names=organizations.map(o=>{
      const name=clean(o.name)
      const full=q.includes(name)
      const short=name.length>=4&&q.includes(name.slice(0,2))&&!['产业','云梦','园区'].includes(name.slice(0,2))
      const person=o.person.split(' · ')[0]
      return {o,score:full?16:short?8:person&&q.includes(clean(person))?7:0}
    }).filter(o=>o.score>0).sort((a,b)=>b.score-a.score)
    const aliases=unique([s.name,s.line,s.process,s.solution,s.service,...s.aliases]).filter(x=>x).filter(n=>q.includes(clean(n)))
    const direct=(names[0]?.score??0)+aliases.reduce((a,v)=>a+v.length,0)
    const broad=organizations.reduce((n,o)=>Math.max(n,matchScore(q,o.name+o.about+o.person+o.place)),0)
    const facts=currentFacts(b.facts.filter(f=>f.sid===s.id))
    const best=Math.max(...facts.map(f=>matchScore(q,f.quote+f.source+f.scope)),0)
    return {s,org:names[0]?.o,direct,score:direct+Math.min(4,broad)+Math.min(5,best)}
  }).sort((x,y)=>y.score-x.score)
}
function detectIntent(q:string,context:boolean):Intent{
  if(gateQuery(q)||historyQuery(q)&&!/(找谁|问谁|联系谁|对接谁|电力|厂房|增容)/.test(q))return 'fit'
  if(waitingQuery(q))return 'path'
  if(/跟谁谈|和谁谈|找谁|去哪[里儿]?找|谁来谈|先谈谁|联系谁|找哪[个家]|要见谁|该约谁|约哪[个家]|对接谁|先拜访|哪位负责/.test(q))return 'target'
  if(/(两个产业|几个产业|全县|全区|全市|各行业|跨行业|下一阶段|下一步|各产业|哪些产业|跨产业|共性|最值得|哪个项目|哪个产业|优先|先做什么|先做哪|重点关注|先抓)/.test(q)&&!/(打样|技改|共享|引进还是|比较.*方案|见谁|联系谁)/.test(q))return 'compare'
  if(/(哪里找|在哪找|去哪|找谁|谁谈|谁做|谁能|哪家|哪些企业|哪些公司|哪几家|在哪|名单|推荐.*企业|约谁|见谁|拜访|招什么|供应商|对接对象|联系|客户线索|向谁)/.test(q))return 'target'
  if(/(技改|共享|共用|路径|存量|瓶颈|堵点|短板|能力提升|补上能力|补能力|共生|依附型|过流型|衰退型|打样慢|提速|升级|试单|复盘|复购|签收|转单结果|首单|首笔采购|交付改善)/.test(q))return 'path'
  if(/覆盖率|约谈线|准备约谈|暂缓|还招|还要招|改判|门槛/.test(q)&&/为什么|怎么|算|理由|依据|哪来|哪儿|变|改判|覆盖率|门槛/.test(q))return 'fit'
  if(/(要问|怎么问|回访|证据|追问|再核|核实什么|不确定|还缺|过期|矛盾|调查|信息有误|哪条.*有误|错在哪里|最怕哪条|该先问谁)/.test(q))return 'verify'
  if(/(厂房|平米|承接|落地条件|接得|接住|能不能接|电力|供电|用电|配电|增容|余量|接得下|接不接|kva|千伏安|m2|平方米|缺电)/i.test(q))return 'host'
  if(/(招|建|年产|投资|扩产|生产线|约谈|引|值不值|合适|推进|订单|覆盖|差多少|多少吨|谈不谈|落地|产能|值得|划算|是否|能否|再开|洽谈|转单|开工率|建议|门槛|签约|改成)/.test(q))return 'fit'
  if(/(介绍|是谁|做什么|供需|说过|档案|情况|走访|近况|原话|背景|进展|查一|资料|需要什么|需求)/.test(q))return 'subject'
  return context?'fit':'general'
}
export const askedSpace=(s:string)=>/流空间|迁徙指数|人口流|技术流|资本流|城市联系|地级市参照|线索城市|为什么选.{1,9}(市|汉|阳|州|城)|为什么先(谈|找|去)(武|鄂)|为何先(看|找|去|谈)(武|鄂)|先看武汉|先选武汉|为什么是这座城市|为什么是武汉|为什么去武汉|外地资源|联合专利|城市对照|选哪座城市/.test(s)
export const askedMandate=(s:string)=>/本期目标|发展目标|国土空间|当前目标|规划要求|地方规划|产业规划|十五五|规划依据|规划约束|交给招商|优先任务|哪份规划/.test(s)
export function localPlan(b:Book,q:string,parent?:Inquiry,sid?:Id,basis?:Plan):{plan:Plan,unmatched:boolean,explicit:boolean} {
  const question=clean(q)
  const candidates=matches(b,question)
  const best=candidates[0]
  const full=best.direct>0
  const context=parent?.sid??sid
  const unrelated=!full&&historyQuery(question)&&referencesAnotherSubject(question)
  const prior=!context&&!full&&!unrelated?matchHistory(b,question):undefined
  const waits=!context&&!full&&waitingQuery(question)?b.sectors.map(s=>assess(b,s.id)).filter(a=>a.bottleneck):[]
  const group=waits.length===1?waits[0].s.id:undefined
  const implied=prior??group??(askedSpace(question)?b.directions?.at(-1)?.sid:askedMandate(question)?council(b).order[0]:undefined)
  const chosen=full?best:candidates.find(x=>x.s.id===(context??implied))??best
  const s=chosen.s
  if(isStudyQuestion(question,parent?.plan.intent==='study'&&!full)){
    const base=!context&&!full?b.sectors[0].id:s.id
    const plan:Plan={sid:base,intent:'study',tools:baseTools('study'),countyTrial:countyConditions(question,basis??parent?.plan,b.studies?.at(-1))}
    return {plan,unmatched:false,explicit:full}
  }
  const org=chosen.org??(parent?.sid===s.id?b.orgs.find(o=>o.id===(basis??parent.plan).org):undefined)
  let intent=detectIntent(question,!!context)
  const explicit=candidates.filter(x=>x.direct>0).map(x=>x.s.id)
  if(explicit.length>1)intent='compare'
  if(full&&intent==='compare'&&explicit.length===1&&!/各产业|哪个产业|全县|全区|全市|各行业|跨行业|最值得|各个项目/.test(question))intent='path'
  if(intent==='general'&&org)intent='subject'
  if(intent==='general'&&full&&!org)intent='fit'
  const unmatched=unrelated||!implied&&!context&&!full&&intent!=='compare'&&best.score<3
  const plan:Plan={sid:s.id,intent,org:org?.id,tools:baseTools(intent)}
  if(intent==='compare'){
    const group=explicit.length>1?b.sectors.filter(i=>explicit.includes(i.id)):b.sectors
    plan.compare=group.map(i=>i.id).sort((x,y)=>priority(assess(b,y)).score-priority(assess(b,x)).score)
    plan.sid=plan.compare[0]
  }
  if(!plan.compare)readAssumptions(b,s,question,plan,org,(historyQuery(question)||gateQuery(question))&&!/(如果|假如|假设|改为|变成|刚刚假定|刚才的假设|按假设)/.test(question)?undefined:basis??parent?.plan)
  if(historyQuery(question)&&!isScenario(plan)&&!plan.compare)plan.tools.push('回查历次研判')
  if(isScenario(plan)||plan.periodNote){
    if(plan.intent==='subject'||plan.intent==='general'){
      plan.intent=[plan.needSpace,plan.needPower,plan.supplySpace,plan.supplyPower,plan.plusSpace,plan.plusPower].some(v=>v!=null)?'host':'fit'
      plan.tools=baseTools(plan.intent)
    }
    if(!plan.tools.includes('算订单覆盖率'))plan.tools.unshift('算订单覆盖率')
  }
  if(!plan.compare&&askedSpace(question)){
    plan.tools.unshift('查流空间联系')
    plan.contextInquiry=parent?.sid===s.id?parent.id:onFile(b,s.id)?.inquiry
  }
  if(!plan.compare&&askedMandate(question))plan.tools.unshift('查规划与任务')
  return {plan,unmatched,explicit:full||!!implied}
}
export function refsFor(b:Book,a:Assessment,question:string,org?:Id){
  const rank=(f:Fact)=>matchScore(question,f.source+' '+label(f.metric,a.s)+' '+f.quote+' '+f.scope+' '+displayValue(f,a.s))+(f.org===org?30:0)+(f.trust==='verified'?1:0)
  return a.facts.filter(f=>!expired(f)&&f.trust!=='inferred').sort((f,g)=>rank(g)-rank(f)).slice(0,8)
}
export function lookupLine(f:Fact,a:Assessment){
  const o=a.orgs.find(o=>o.id===f.org)
  return (o?.name??'')+' · '+label(f.metric,a.s)+' '+displayValue(f,a.s)+'（'+recordKind(f)+'，'+f.date+'）'
}
export function candidateLines(a:Assessment){return outreach(a)}
export function runTools(b:Book,plan:Plan,question:string):SourceTool[]{
  const result:SourceTool[]=[]
  if(plan.intent==='study'){
    const a=assess(b,plan.sid),method=traceCounty(b,plan,a)
    return [
      {name:'算县域分型',text:method.trace,refs:method.refs},
      {name:'看产业联系',text:method.route+' '+method.check.rival+' '+method.check.question,refs:method.check.refs}
    ]
  }
  const listed=plan.compare??[plan.sid]
  if(plan.compare){
    const current=council(b,listed)
    result.push({name:'排任务顺序',text:'本期目标是'+goals[focusGoal(b)].label+'。'+priorityRule+'\n'+current.summary+'\n'+current.moveNote,refs:unique(current.rows.flatMap(x=>x.refs))})
  }
  for(const sector of listed){
    const a=assess(b,sector,sector===plan.sid?plan:undefined)
    const d=diagnose(a), cases=candidateLines(a)
    const add=(name:ToolName,text:string,refs:string[])=>result.push({name,text:(listed.length>1?'【'+a.s.name+'】':'')+text,refs:unique(refs)})
    for(const name of unique(plan.tools)){
      switch(name){
        case '查流空间联系':{
          const mate=onFile(b,sector,plan.contextInquiry?{id:plan.contextInquiry}:undefined)
          const r=mate?.link
          if(!r){add(name,'本项目还没有选定外部联系。先在流空间核对城市、地理范围与方向。',[]);break}
          const layers=r.scope==='xiaogan'?allLocal.filter(f=>f.scope===r.scope&&f.from===r.from&&f.to===r.to).map(f=>series[f.kind].title+' · '+reading(f)+'，同方向第 '+f.rank).join('。'):''
          const names=findOrg(b,sector,r)
          const limit=r.scope==='xiaogan'?'这些是孝感市级参照。':''
          const warning='不能由城市联系推断企业投资意愿或可转订单。'
          const firms=names.map(n=>n.name+'在'+n.place+'，可联系'+(n.person||'项目方')).join('。')
          add(name,routeLine(r)+'。'+(layers||reading(r)+'。'+r.note.replace(' → ',' 投资于 '))+'。'+directionEvidence(r)+limit+warning+(firms?'\n地方档案另有线索，'+firms+'。':''),[])
          break
        }
        case '查规划与任务':{
          add(name,assignmentLine(b,sector),proposal(b,sector).refs)
          break
        }
        case '回查历次研判':{
          if(!plan.compare&&!isScenario(plan)){
            const past=tracePrior(b,a,question)
            if(past)result.push(past.trace)
            else add(name,'还没有能与当前条件直接比较的正式旧版。请按现有档案说明测算依据。',a.relevant)
          }
          break
        }
        case '查本地记录':{
          const refs=refsFor(b,a,question,plan.org)
          const selected=plan.org?refs.filter(f=>f.org===plan.org):refs
          const meaningful=selected.slice(0,plan.intent==='subject'||plan.intent==='general'?7:4)
          const p=a.purchase
          const trading=p&&(tradeQuery(question)||/采购|大货|回单/.test(question))&&(!plan.org||plan.org===p.org.id)
          const recall=trading?p.desc+' 年可转意向 '+p.amount+'。按单核对的采购量不得叠加到年度订单覆盖率。':''
          if(gateQuery(question)&&!plan.compare&&!isScenario(plan)){
            add(name,gateSource(a),[...a.capacity.refs,...a.gate.refs])
            break
          }
          add(name,recall+meaningful.map(f=>lookupLine(f,a)).join('。')||'档案里还没有适用的记录。',unique([...meaningful.map(f=>f.id),...(trading?[p.expected.id,...(p.invoice?[p.invoice.id]:[]),...(p.orders?.refs??[])]:[])]))
          break
        }
        case '算订单覆盖率':{
          const quantities=a.rows.map(r=>r.org.name+' '+num(r.amount)+' '+a.s.unit+'（'+r.basis+'）').join('、')+(a.supplement?'。新增 '+num(a.supplement,3)+' '+a.s.unit+' 仅为假设，尚未入库，原各家数量不变。':'')
          const signal=isScenario(plan)&&listed.length===1?'按假设测算。'+scenarioWords(plan,a)+'。':''
          add(name,signal+a.title+'。'+a.line+' '+(a.cap!=null?'设计产能 '+num(a.cap)+' '+a.s.unit+'。':'')+(a.threshold!=null?'约谈需 '+num(a.threshold)+' '+a.s.unit+'。':'')+quantities,unique([...a.rows.flatMap(r=>r.refs),...a.capacity.refs,...a.gate.refs]))
          break
        }
        case '核对园区余量':{
          const text=a.resources.map(r=>{
            const u=r.m==='power'?' kVA':' ㎡'
            return (r.m==='power'?'电力':'厂房')+'可用 '+num(r.available.n)+u+'，需 '+num(r.need)+u+'，'+(r.rest==null?'待核实':(r.rest<0?'缺 ':'余 ')+num(Math.abs(r.rest))+u)
          })
          add(name,(a.park?.name||'园区')+' · '+text.join('。')+'。只核对厂房与电力。',a.resources.flatMap(r=>r.refs))
          break
        }
        case '找对接对象':{
          add(name,cases.slice(0,5).map(x=>x.text).join('\n')||'暂无匹配的对接线索，先补供方名录。',cases.flatMap(x=>x.refs))
          break
        }
        case '比较补链路径':{
          const periods={pilot:'试单准备',upgrade:'改造调试',meet:'建成试产'}
          const comparison=d.paths.toSorted((x,y)=>(x.days??Infinity)-(y.days??Infinity)).map(x=>{
            const limit=x.days==null?'周期待核':periods[x.key]+'约 '+num(x.days,3)+' 天'
            return x.name+' · '+limit+'。'+x.reason
          })
          add(name,(a.impact?d.sub+' ':'')+comparison.join('\n')+'\n优先任务为'+d.action+'。',unique([...d.paths.flatMap(p=>p.refs),...d.refs]))
          break
        }
        case '查证据缺口':{
          const gaps=a.gaps.slice(0,4)
          add(name,gaps.map(g=>g.org.name+' · '+g.type+'。'+g.why+'。'+g.question).join('\n')||'已维护的关键指标未发现冲突。仍需核实项目合规、价格和合同。',gaps.flatMap(g=>g.refs))
          break
        }
        case '看产业联系':{
          const rows=a.slow.map(w=>w.org.name+' '+num(w.current)+' 天，希望 '+num(w.target)+' 天')
          const prior=a.actions.filter(x=>x.status==='done').slice(-2).map(x=>x.title+' · '+x.outcome?.summary)
          add(name, d.kind+'线索，'+d.initial+'。产值变动 '+pct(d.growth)+'，本地配套率 '+pct(d.share.n)+'，投产率 '+pct(d.operating.n)+'。'+d.headline+'。'+d.sub+rows.join('，')+'。'+prior.join('。'),[...d.refs,...a.slow.flatMap(w=>w.refs),...a.slots.refs])
          break
        }
      }
    }
    if(a.gaps.some(g=>g.type==='冲突'||g.type==='口径不符'||g.weight>70)&&!plan.tools.includes('查证据缺口')){
      const g=a.gaps[0];add('查证据缺口',g.org.name+' · '+g.why+'。'+g.question,g.refs)
    }
  }
  return result
}
export function localAnswer(b:Book,p:Plan,question:string,tools:SourceTool[]){
  const a=assess(b,p.sid,p),d=diagnose(a)
  if(p.intent==='study')return replyCounty(b,p,a,question)
  if(askedSpace(question)&&!isScenario(p)&&tools.some(t=>t.name==='查流空间联系'))return tools.find(t=>t.name==='查流空间联系')!.text+'\n'+proposal(b,p.sid).check
  if(askedMandate(question)&&!p.compare&&!isScenario(p))return assignmentLine(b,p.sid)
  if(p.periodNote&&!isScenario(p))return p.periodNote+'\n按原档案判断，'+a.title+'。'+a.line
  const prefix=(p.periodNote?p.periodNote+'\n':'')+(isScenario(p)?'情景测算采用'+scenarioWords(p,a)+'。\n':'')
  if(p.intent==='compare'){
    const desk=council(b,p.compare??[p.sid])
    return [desk.moveNote,desk.summary].filter(Boolean).join('\n')
  }
  const g=a.gaps[0]
  const focus=g&&g.weight>=70?`先问${g.org.name}。${g.question}`:a.next+'。'
  const see=(name:ToolName)=>tools.find(t=>t.name===name)?.text??''
  if(a.supplement){
    const math='现有买家按 '+num(a.baseVolume,3)+' '+a.s.unit+'计，假设新买家另有 '+num(a.supplement,3)+' '+a.s.unit+'可转订单。'
    if(a.verdict==='blocked')return math+'即使有这些订单，园区仍接不住。'+a.line
    return (p.periodNote?p.periodNote+'\n':'')+math+a.line+'\n'+(a.verdict==='meet'||a.verdict==='prepare'?'如果核实，可以重议约谈，先保留原安排。':a.title+'。')+a.support+'。'
  }
  const buying=a.purchase
  if(gateQuery(question)&&!isScenario(p))return gateSource(a)
  if(buying&&tradeQuery(question)&&(!p.org||p.org===buying.org.id)&&!['host','target','verify'].includes(p.intent)){
    const list=buying.orders
    const traded=list&&list.count>1&&!list.stale
    const line=traded?'首笔 '+num(list.start,3)+' '+a.s.unit+'，后续核实 '+num(list.addition,3)+' '+a.s.unit+'，累计采购 '+list.amount+'。':buying.desc
    const signed=traded&&list?.latest?.quantity?'最新一笔 '+num(list.latest.quantity,3)+' '+a.s.unit+'，约定 '+num(list.latest.agreed)+' 天，实际 '+num(list.latest.received)+' 天签收。':''
    const rule=buying.n!=null?'实际采购不能再加到 '+buying.amount+' 的年可转量上。':''
    const fit=/招|引进|覆盖|约谈|产能|可转|转单/.test(question)?'\n'+a.title+'。'+a.line:''
    const contrast=list?.cross?'\n'+list.cross.source+'反馈“'+list.cross.words.slice(0,120)+'”。':''
    return prefix+line+signed+rule+fit+contrast+(traded&&list?.next?'\n'+list.next:'')
  }
  if(!isScenario(p)&&tools.some(t=>t.pair)){
    const past=tracePrior(b,a,question)
    if(past)return past.summary
  }
  if(waitingQuery(question)&&a.slow.length){
    const who=a.slow.map(w=>w.org.name+' '+num(w.current)+' 天，期望 '+num(w.target)+' 天').join('。')
    return (a.impact?'此前有 '+a.slow.length+' 家反映'+a.s.process+'用时过长。':d.headline+'。')+who+'。\n'+d.sub
  }
  if(/税收|纳税|缴税|税源|税金|税额|贡献.*税/.test(question))return '现有档案不足以估算新增税收。请项目方提供分年度销售与进项测算、适用税种和纳税主体，再由当地财税部门核对本地留存口径。订单覆盖率不能用来推算税额。'
  if(/就业|招聘人数|用工人数|多少岗位|新增岗位/.test(question))return '现有档案没有可核实的用工计划。请项目方按投产阶段区分新增岗位、调入员工和外包用工，再和园区核对本地可招到的人数。'
  if(/有钱|钱够|盈利|利润|赚不赚|能赚|挣不挣|能挣|回本|投资回报|回收期|现金流/.test(question))return '现有资料不足以估算项目收益或资金缺口。应向项目方另核投资预算、资金来源、报价和成本。订单覆盖率只用于判断是否值得约谈。\n'+a.line
  switch(p.intent){
    case 'host':return prefix+a.support+'。\n'+see('核对园区余量')+'\n'+(a.blocked.length?'先请'+(a.park?.person||'园区运营组')+'核实扩容排期，再和项目方谈分期。':a.title+'。'+focus)
    case 'verify':return see('查证据缺口')+'\n记录原话、时间与适用范围，确认后再更新判断。'
    case 'subject':return see('查本地记录')+'\n'+(g&&g.org.id===p.org?g.question:'')
    case 'target':{
      const visits=outreach(a)
      if(!visits.length)return see('找对接对象')
      const lead=visits[0]
      return '先找'+lead.place+'的'+lead.o.name+'，联系'+lead.who+'。'+lead.why+'\n'+lead.expect+(visits[1]?'\n'+visits[1].o.name+'（'+visits[1].place+'，'+visits[1].who+'）可以'+(visits[1].blocked?'保留作后续备选。':'同步核对。'+visits[1].question):'')
    }
    case 'path':{
      if(a.impact&&!/技改|共享服务|路径|再招|比较方案|继续招商|哪种方案/.test(question)){
        return d.headline+'。'+d.sub
      }
      const details=see('比较补链路径').replace(/\n优先任务为[^\n]*。$/,'')
      return (a.impact?'':d.headline+'。'+d.sub+'\n')+details
    }
    case 'general':return see('查本地记录')+'\n'+see('查证据缺口')
    default:return prefix+a.title+'。'+a.line+'\n'+a.support+'。'+focus
  }
}
export function answerTag(b:Book,p:Plan){
  const base=(p.compare??[p.sid]).map(s=>evidenceTag(assess(b,s,s===p.sid?p:undefined))).join('.')
  const hasMap=p.tools.includes('查流空间联系')
  const hasGoal=p.tools.includes('查规划与任务')||!!p.compare
  const link=hasMap?onFile(b,p.sid,p.contextInquiry?{id:p.contextInquiry}:undefined)?.id:undefined
  const policy=hasGoal?[b.targets?.at(-1)?.id,b.readings?.at(-1)?.id,b.assignments?.findLast(x=>x.sid===p.sid)?.id].filter(Boolean):[]
  return [base,link,...policy].filter(Boolean).join('.')
}
