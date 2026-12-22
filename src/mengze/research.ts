import { assess } from '../../shared/analysis.ts'
import { council,agenda } from '../../shared/council.ts'
import { localPlan,refsFor } from '../../shared/agent.ts'
import { filesFor, focusGoal, goals } from '../../shared/planning.ts'
import { replyCounty, countyResearch, isStudyQuestion,traceCounty } from '../../shared/study-question.ts'
import { geoFor,cityEvidence } from './regions.ts'
export { geoFor,seriesFor } from './regions.ts'
import { label,num,displayValue,expired } from '../../shared/format.ts'
import { estimate,subjects } from './evidence.ts'
import { key } from './types.ts'
import type { Book,Geo,Frame,Agent,Tool,ToolCall,Route,Thread,Submission,Intent } from './types.ts'

export const distinct=<T,>(rows:T[])=>[...new Set(rows)]
export const isProject=(s:string)=>/值得.{0,7}(建|招|谈|见|约|引)|值不值|招.{0,4}新线|新线|选址|新产线|约谈|投产|能不能招|要不要招|引进|订单覆盖|产能缺口|招引|是否要招/.test(s)
export const isFlow=(s:string)=>/武汉.{0,10}深圳|深圳.{0,10}武汉|迁徙|人口流|技术流|资本流|技术联系|找外地伙伴|外地找|找外地企业|先去哪里找|跨城对照|联合专利|区域联系|流空间|资金往来|城市联系|哪个城市|城际|外部资源|技术来源|跨市|专利合作|资金流向/.test(s)
export const isContact=(s:string)=>/联系人|对接人|联系方式|负责采购|联系谁|找谁|通讯录|对接谁|负责人是谁/.test(s)
export const isStrategy=(s:string)=>/全县|区域发展|产业发展|提升.{0,6}配套率|共生|优先|集群|制约|共性|共享|产业诊断|发展方向|本地配套率|复盘|短板|瓶颈|产业研判|产业排序|先抓|先补哪/.test(s)
export const isUpdate=(s:string)=>/更新|整理|归档|补录|维护|录入|上传|存入|收录|记入|登记|校对|改一下|导入|梳理.{0,9}(资料|纪要)/.test(s)
export const isPhone=(s:string)=>/回访|拨打|通话|打电话|问一下.{1,6}经理/.test(s)
export const isPlan=(s:string)=>/国土|规划|十五五|本期目标|政策|用地|鄂政(?:发|函|办发)|省政府公报/.test(s)
export const isSite=(s:string)=>/园区|厂房|用电|用地|电力|要素|配电|用能|电容|千伏|承载|能接|空间余量|增容/.test(s)
export const utilityOnly=(s:string)=>/厂房|用电|供电|可用电力|配电|电力|千伏安|增容|变压器|kva|㎡|平方米|承载条件/i.test(s)&&!/引进|新线|是否招|值得招|订单|约谈|供需|企业数|规划|共生|落地项目|优先|配套率/.test(s)
export const roleFor=(intent:Intent):Agent=>{
  if(['园区配套','区域联系','项目评估'].includes(intent))return '衡策'
  if(['产业研判','规划研究'].includes(intent))return '观澜'
  return '知微'
}
function infer(s:string,t:Thread):Intent{
 if(isContact(s)&&!isProject(s))return '联系人'
 if(isFlow(s))return '区域联系'
 if(isUpdate(s)&&!isProject(s)&&!isPlan(s)&&!isStrategy(s))return '更新资料'
 if(isPhone(s)&&!isProject(s)&&!isStrategy(s))return '回访准备'
 if(isStrategy(s)||isStudyQuestion(s))return '产业研判'
 if(isPlan(s))return '规划研究'
 if(isProject(s)||/招商|订单|覆盖率|项目评估|门槛|试算|测算|重算|改判|扩产/.test(s))return '项目评估'
 if(isSite(s))return '园区配套'
 if(/档案|查找|查一|资料|名单|企业|哪几家|原话|原文|纪要|走访|检索|核实/.test(s))return '资料检索'
 return t.memo.intent??'一般问答'
}
export function localRoute(b:Book,t:Thread,req:Submission):Route {
 const s=req.text
 const ask=localPlan(b,s,undefined,t.memo.sid)
 const lead=subjects(b,s)[0]??subjects(b,req.docs?.map(d=>d.text).join('\n')??'')[0]
 const sid=req.useSid??lead?.sid??(ask.explicit?ask.plan.sid:t.memo.sid)??council(b).order[0]
 const org=lead?.id??(sid===t.memo.sid?t.memo.org:undefined)
 const intent=req.intent??(req.docs?.length&&!isProject(s)?'更新资料':infer(s,t))
 const agent=req.seat&&req.seat!=='联合会商'?req.seat:t.seat!=='联合会商'?t.seat:roleFor(intent)
 return {agent,intent,sid,org,tools:[]}
}
export function toolsFor(route:Route,frame:Frame):Tool[]{
 const q=frame.query
 const needed:Record<Intent,Tool[]>={
  '资料检索':['地方档案'],'联系人':['地方档案'],'更新资料':['地方档案'],'回访准备':['地方档案'],
  '项目评估':['订单测算','产业园区'],'园区配套':['承载条件'],
  '区域联系':['流空间'],'一般问答':[],
  '产业研判':isStudyQuestion(q)?['共生研判']:['产业排序','产业园区','规划依据'],
  '规划研究':['规划依据']
 }
 // A request for one explicit comparison must not pull unrelated factory cards
 // into the thread. Compound requests still preserve their second question.
 if(route.intent==='区域联系'){
   const direct:Tool[]=['流空间']
   if(utilityOnly(q))direct.push('承载条件')
   if(/订单覆盖|产能缺口|订单测算/.test(q))direct.push('订单测算')
   if(/园区分布|园区位置|产业园区图/.test(q))direct.push('产业园区')
   if(/联系人|企业名录/.test(q))direct.push('地方档案')
   return direct
 }
 if(route.intent==='规划研究'&&!isProject(q)&&!isStrategy(q))return ['规划依据']
 if(route.intent==='产业研判'&&isStudyQuestion(q)&&!isProject(q))return ['共生研判']
 let tools=distinct([...needed[route.intent],...route.tools])
 if(route.intent==='园区配套'&&utilityOnly(q))return /位置|地图|哪儿|厂区|空间分布|园区图/.test(q)?['承载条件','产业园区']:['承载条件']
 if(/排产|排期|走带|共享打样|共享试单|排几批|机时|试样批次/.test(q)&&!isProject(q))tools=distinct<Tool>(['共享排产',...tools])
 if(isFlow(q)&&!tools.includes('流空间'))tools.push('流空间')
 if(isSite(q)&&!tools.includes('承载条件')&&route.agent==='衡策')tools.push('承载条件')
 if(!isFlow(q)&&!route.tools.includes('流空间'))tools=tools.filter(t=>t!=='流空间')
 if(route.intent==='一般问答'&&!tools.length&&route.org)tools.push('地方档案')
 return tools.slice(0,4)
}

export function textsFor(b:Book,f:Frame){
 const a=assess(b,f.sid)
 const orgs=subjects(b,f.query).filter(o=>o.sid===f.sid)
 const named=orgs.length?orgs.map(o=>o.id):f.org?[f.org]:[]
 const contacts=f.intent==='联系人'
 const matched=contacts&&!named.length?a.orgs.filter(o=>o.kind==='本地企业'&&o.person):a.orgs.filter(o=>named.includes(o.id))
 const rows=refsFor(b,a,f.query,f.org)
 const facts=named.length?a.facts.filter(r=>named.includes(r.org)&&!expired(r)):contacts?[]:rows
 const records=f.records.filter(r=>!named.length||!r.org||named.includes(r.org))
 const list=matched.filter(o=>o.person).map(o=>o.name+'　'+o.person)
 const lines=facts.slice(0,8).map(r=>b.orgs.find(o=>o.id===r.org)?.name+'　'+r.source+'（'+r.date+'）'+label(r.metric,a.s)+' '+displayValue(r,a.s)+'。'+r.quote+'（'+r.scope+'）')
 const notes=records.slice(-4).map(r=>r.source+' · '+r.kind+' · '+r.text.slice(0,190))
 return {facts,list,records,matched,lines,notes}
}

export function runTool(b:Book,frame:Frame,type:Tool):ToolCall{
 const id=key(),at=Date.now()
 const result=(title:string,summary:string,detail:string,extra:Partial<Frame>={}):ToolCall=>({id,type,title,summary,detail,frame:{...frame,at,...extra}})
 const a=assess(b,frame.sid,frame.trial),s=a.s,q=frame.query
 switch(type){
  case '共享排产':{
    const count=a.slow.length
    const per=a.batchHours.n
    const total=per!=null?count*per:null
    const name=a.provider?.name??'本地企业'
    const slots=a.slots.n
    return result(a.s.service+' · '+name,total!=null&&slots!=null?count+' 家各一批 · 占用 '+num(total)+' / '+num(slots)+' 小时':'缺少有效机时',
      name+'下月能协调 '+num(slots)+' 小时，每批需 '+num(per)+' 小时。'+
      (count?a.slow.map(w=>w.org.name).join('、')+'各先排一批，共需 '+num(total)+' 小时，目标 '+num(a.targetAvg)+' 天。':'待核实排期需求。')+
      '机时测算不保证如期交付，打样不等于大货通过。',{refs:[...a.slots.refs,...a.batchHours.refs,...a.slow.flatMap(w=>w.refs)]})
  }
  case '地方档案':{
    if(frame.countywide){
      const rows=b.facts.filter(f=>!expired(f))
      const names=b.sectors.map(v=>v.name)
      const stats=b.sectors.map(v=>v.name+' '+rows.filter(item=>item.sid===v.id).length+' 条')
      return result(b.area+' · 地方档案',names.length+' 个产业 · '+rows.length+' 条有效记录',stats.join('，')+'。',{refs:rows.map(v=>v.id)})
    }
    const {facts,matched,lines,list,notes}=textsFor(b,frame)
    const names=matched.map(o=>o.name).join('、')
    const contact=frame.intent==='联系人'
    const title=contact?'企业联系人':frame.intent==='更新资料'?'走访资料核对':'地方档案检索'
    const count=contact?list.length+' 位联系人':facts.length+' 条依据'
    const extra=notes.length?' · '+notes.length+' 份补充':''
    return result(title,(names||s.name)+' · '+count+extra,
       [...list,...notes,...lines].join('\n')||'没有匹配的记录',{refs:facts.map(r=>r.id)})
  }
  case '订单测算':{
    const e=estimate(b,frame)
    const basis=e.rows.map(r=>r.org.name+' '+(r.value==null?'缺全年可转量':num(r.value)+' '+s.unit+(r.test?'（假设）':r.confirmed?'（已核可转量）':'（可转意向）'))).join('，')
    return result((frame.trial?'情景试算':'订单覆盖率')+' · '+(a.lead?.name??s.line),num(e.cover,2)+'% · '+e.residual,
      e.note+'\n'+basis+'。已核可转数量 '+num(e.verified)+' '+s.unit+'，意向不得视同合同。',{refs:distinct([...a.capacity.refs,...a.gate.refs,...a.rows.flatMap(r=>r.refs)])})
  }
  case '产业园区':{
    const e=estimate(b,frame)
    const buyers=a.rows.map(r=>r.org.name)
    const provider=a.provider
    const detail=a.waits.map(w=>w.org.name+'的'+s.process+'用时 '+num(w.current)+' 天，目标 '+num(w.target)+' 天。').join('')
    const slots=provider&&a.slots.n!=null?provider.name+'下月可协调 '+num(a.slots.n)+' 小时，'+(a.batchHours.n?'每批试单预计 '+num(a.batchHours.n)+' 小时。':'')+'试样不等于大货分配。':''
    const label=e.assigned?(frame.trial?'假设分流 ':'已分流 ')+num(e.assigned)+' '+s.unit:buyers.length+' 家需求方'+(provider?' · '+provider.name+'可供'+s.process:'')
    return result('产业联系 · '+(a.park?.name??s.name),label,
      '本地需求方为'+buyers.join('、')+'。'+detail+slots+' '+a.support+'。'+(e.assigned?(frame.trial?'试算分流 ':'买方已分配 ')+num(e.assigned)+s.unit+'。':'没有证据表明需求已经分流。'),
      {refs:distinct([...a.slow.flatMap(w=>w.refs),...a.slots.refs])})
  }
  case '承载条件':{
    const terms=a.resources.map(r=>{
      const u=r.m==='power'?' kVA':' ㎡'
      return (r.m==='power'?'配电':'厂房')+'可用 '+num(r.available.n)+u+'，需求 '+num(r.need)+u+'，'+(r.rest==null?'待核':r.rest<0?'缺 '+num(-r.rest)+u:'余 '+num(r.rest)+u)
    })
    return result(frame.trial?'情景试算 · 园区条件':'园区承载条件',a.support,(a.park?.name??'园区')+'与'+(a.lead?.name??'项目')+'。'+terms.join('。')+'。',{refs:a.resources.flatMap(r=>r.refs)})
  }
  case '流空间':{
    const geo=frame.geo??geoFor(q)
    const {chosen,label,summary,detail}=cityEvidence(geo)
    return result('流空间 · '+label,summary,detail,{geo:{...geo,link:chosen?.id}})
  }
  case '共生研判':{
    const plan=localPlan(b,q,undefined,s.id).plan
    const reply=replyCounty(b,plan,a,q),trace=traceCounty(b,plan,a)
    return result('产业集群与园区共生研究',b.area+' · '+trace.d.kind+(trace.condition?'试算':'初判'),countyResearch+'。'+reply,{refs:trace.refs,trial:plan.countyTrial?{countyTrial:plan.countyTrial}:undefined})
  }
  case '产业排序':{
    const ranking=council(b),pick=agenda(a)
    const topic=/全县|跨行业|所有产业|优先|排[个一]?序|各产业/.test(q)
    const text=topic?ranking.summary:s.name+'。'+pick.action+'。'+pick.text+'。'+pick.why
    return result(topic?'全县产业优先顺序':s.name+' · 发展约束',topic?ranking.rows.map(r=>r.a.s.name).join(' → '):pick.action,text,{refs:pick.refs})
  }
  case '规划依据':{
    const pool=filesFor(b).filter(d=>d.topic!=='enterprise'||q.includes('华盛'))
    const digits=(s:string)=>s.normalize('NFKC').replace(/[\s〔〕【】[\]()]/g,'')
    const score=(p:typeof pool[number])=>{
      if(p.index&&digits(q).includes(digits(p.index)))return 10
      if(q.includes(p.title)||p.mark&&q.includes(p.mark))return 8
      if(p.id==='xg-25'&&/孝感|存量用地/.test(q))return 7
      if(p.id==='hb-2'&&/省国土|盘活存量/.test(q))return 7
      if(p.id==='wh-26'&&/都市圈/.test(q)||p.id==='hb-23'&&/工业化|小单快反/.test(q))return 6
      return q.includes(p.short)?2:0
    }
    const documents=pool.sort((u,v)=>score(v)-score(u))
    const top=documents[0]
    const matched=top&&score(top)>=6&&(!documents[1]||score(top)>score(documents[1]))
    const blurb=matched?top.index.replace(/\s+号/,'号')+' · '+top.short:top?documents.length+' 份材料':'未找到匹配文件'
    const goal=goals[focusGoal(b)]
    return result('地方目标与规划原文',blurb,
      '本地目标是'+goal.label+'。'+documents.map(d=>d.title+'，'+d.issuer+'，'+d.index+'，'+d.date+'，'+d.section+'，“'+d.quote+'”。'+d.limit).join('\n'),{refs:documents.map(d=>d.id),paper:matched?top.id:undefined})
  }
 }
}
