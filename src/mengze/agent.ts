import {activity} from './catalog.ts'
import { agents } from '../../shared/meeting.ts'
import { assess } from '../../shared/analysis.ts'
import { localPlan } from '../../shared/agent.ts'
import { council } from '../../shared/council.ts'
import { goals,focusGoal } from '../../shared/planning.ts'
import { num } from '../../shared/format.ts'
import { isStudyQuestion,traceCounty,coefficient } from '../../shared/study-question.ts'
import { cityEvidence } from './regions.ts'
import { agendaFor,minuteFor } from './minutes.ts'
import { dataFor,estimate,hypothetical,pauseCall,readEvidence,subjects } from './evidence.ts'
import { distinct,utilityOnly,geoFor,isContact,isFlow,isPhone,isPlan,isProject,isSite,isStrategy,isUpdate,localRoute,roleFor,runTool,textsFor,toolsFor } from './research.ts'
import { key } from './types.ts'
import type { Agent, Book, Choice, Evidence, Frame, Intent, Memo, Route, State, Submission, Thread, Tool, ToolCall, Turn } from './types.ts'

type Packet={choice?:Route,model?:string,delta?:string,offline?:boolean,done?:boolean}
async function ask(mode:'answer'|'select',agent:Agent,query:string,context:string,signal:AbortSignal,emit:(packet:Packet)=>void) {
 const res=await fetch('/api/meeting',{method:'POST',signal,headers:{'Content-Type':'application/json'},
  body:JSON.stringify({mode,agent,query:query.slice(0,4100),context:context.slice(0,12480)})})
 if(!res.ok||!res.body)throw Error('not available')
 const stream=res.body.pipeThrough(new TextDecoderStream()).getReader()
 let tail='',complete=false
 try{
  while(true){
    const {value,done}=await stream.read()
    if(done)break
    signal.throwIfAborted()
    const lines=(tail+value).split('\n')
    tail=lines.pop()??''
    for(const line of lines){
      if(!line)continue
      const value:Packet=JSON.parse(line)
      if(value.offline)throw Error('offline')
      if(value.done||value.choice)complete=true
      emit(value)
    }
  }
 }finally{stream.releaseLock()}
 if(!complete)throw Error('incomplete')
}

export type Host={
 state:()=>State,
 thread:()=>Thread,
 update:(memo:Partial<Memo>)=>void,
 records:(data:Evidence[])=>void,
 add:(turn:Turn)=>void,
 edit:(id:string,patch:Partial<Turn>)=>void,
 show:(call:ToolCall)=>void,
}
const join=(v:string[])=>v.filter(Boolean).join('\n')
const systemInfo=(b:Book,t:Thread)=>JSON.stringify({
 地区:b.area,本期目标:goals[focusGoal(b)].label,
 已有产业:b.sectors.map(s=>[s.id,s.name,s.line,b.orgs.filter(o=>o.sid===s.id&&o.kind!=='产业部门').map(o=>[o.id,o.name])]),
 当前话题:t.memo,参与者:t.members,前文:t.turns.filter(r=>r.from==='我').slice(-4,-1).map(r=>r.text.slice(0,135))
})

function roleRequest(q:string,req:Submission,t:Thread){
 return agents.find(a=>q.match(new RegExp('[@＠]'+a+'|^请?'+a+'[，, ：:]')))|| (req.seat&&req.seat!=='联合会商'?req.seat: t.seat==='联合会商'?undefined:t.seat)
}

function tiedAnswer(b:Book,frame:Frame,extra:Evidence[],blocked:boolean,priorIntent:Intent|undefined){
 const e=estimate(b,frame),u=e.a.s.unit
 const latest=extra.at(-1)
 const stop=blocked?'已暂停回访，没有拨出。':''
 if(!latest)return stop
 const qty=latest.value==null?'':num(latest.value)+' '+u
 const actor=b.orgs.find(o=>o.id===latest.org)?.name??''
 if(latest.kind==='期间数量')return stop+qty+'是'+latest.scope+'的量，单独保留，不折算成年量。'+(priorIntent==='项目评估'||e.unknown?'未来一年扣掉指定采购和锁定合同后，能转给本地多少'+u+'？':'')
 if(latest.kind==='外协总量')return stop+actor+'的 '+qty+' 是外协总量。还需要扣掉指定供方和锁定合同，才能计入新线。'
 if(latest.kind==='年度可转')return stop+(actor||'这家企业')+'的全年可转意向为 '+qty+'，'+(extra.some(v=>v.kind==='期间数量')?'单月量另存。':'')+'在拿到采购凭证前，按意向计算。'
 if(latest.kind==='待核口径')return stop+'这笔 '+qty+' '+latest.scope+'，我先保留原话。请补充买方名称、统计周期和剔除指定采购后的可转量。'
 if(latest.kind==='打样结果')return stop+'打样与大货分别记录。'+(latest.scope.includes('待完成')?'大货审核还没通过，':'还需要大货准入和买方分配，')+'可争取量维持 '+num(e.remaining)+' '+u+'。'
 if(latest.kind==='供应意向')return stop+qty+'暂不扣减。'+latest.scope+'，新线仍可争取 '+num(e.remaining)+' '+u+'。'
 if(latest.kind==='买方分配'||latest.kind==='交付回执')return stop+(e.conflict?'这笔分配超出原订单池，核对买方和年度前不扣减。':'买方已把同一批中的 '+qty+'分给本地企业。'+(latest.kind==='交付回执'?'本批已有交付记录。':'大货条件已具备，实际交付仍要跟踪。'))
 if(latest.kind==='联系记录')return stop+'已留下本次反馈。'+latest.scope+'，当前没有足够证据变动订单量。'
 return stop+'已读到补充材料，保留了原文。数量和统计周期需再核对。'
}

export async function respond(h:Host,req:Submission,signal:AbortSignal){
 const {boot,local}=h.state()
 const b=boot.book,t=h.thread(),memo=t.memo,q=req.text.trim()
 const model=!local&&boot.status.text
 const fresh=localRoute(b,t,req)
 const directed=roleRequest(q,req,t)
 const block=pauseCall(q)
 const paused=block||!!memo.noCall&&!/可以回访|重新回访|恢复回访|允许回访|开始模拟回访/.test(q)
 const sid0=fresh.sid
 const antecedent=t.turns.filter(m=>m.from!=='我'&&m.from!=='系统'&&m.tools?.length).at(-1)
 const reviseFlow=antecedent?.tools?.some(c=>c.type==='流空间')&&q.length<36&&/^(?:那|再|查|换|对比|看|也|如果|改|只|同|比较|继续|现在|把|[技人资]|流入|流出)/.test(q)&&/(?:技术|资本|人口|专利|流入|流出|迁入|迁出|投资|迁徙|资金|流向)/.test(q)&&!isSite(q)&&!isProject(q)&&!isUpdate(q)
 const before=dataFor(h.state().records,t.id,sid0)
 const possible=!!req.docs?.length||/吨|件|分配|回执|打样成功|打样通过|试样通过|试单.{0,15}天|审核|准入|签收|供方承诺|分担|上月|去年|全年/.test(q)
 const assumption=!!req.trial||hypothetical(q)||/\d\s*(?:kva|千伏安|㎡|平方米)/i.test(q)&&/只需|变更|改变|改为|提高|新增|调至|假如|测算|试算|重算|如果|分期|首期|一期只/.test(q)
 const numbers=/([0-9零〇一二两三四五六七八九十百千万亿点])\s*(吨|件)/.test(q)
 const raw=possible&&!req.trial&&(!assumption||numbers)&&!(/问|[?？]|是多少|为什么|够吗|值不值|值得|还差|能否|多少|如何|是否|怎么办|怎么/.test(q)&&!block&&!req.docs?.length&&!/回执|补充|纪要写|更正/.test(q))?readEvidence(b,t,req,sid0,before):[]
 const evidence=assumption?[]:raw
 const entry=evidence.at(-1)
 const previousProject=!!memo.project&&sid0===memo.sid
 const a0=assess(b,sid0)
 const field=a0.rows.find(r=>r.estimated||r.missing)?.org
 const buyer=subjects(b,q).find(o=>a0.rows.some(r=>r.org.id===o.id))?.id??(sid0===memo.sid?memo.buyer:undefined)??field?.id
 const inMeeting=t.seat==='联合会商'
 const preview=localPlan(b,q,undefined,sid0).plan
 const match=!!req.useSid||subjects(b,q).length>0||b.sectors.some(s=>[s.name,...s.aliases].some(k=>q.includes(k)))
 const generalUpdate=fresh.intent==='更新资料'&&!entry&&!block&&!match&&!memo.sid&&!req.docs?.length
 const untitledProject=!match&&!memo.sid&&!req.docs?.length&&/一个项目|一个招商|某个项目|研判项目|招商项目|这条线/.test(q)&&!isFlow(q)
 const noEvidence=!match&&/光伏|光刻|电子信息|氢能|航空|半导体|船舶|光电子|锂电|芯片|纺织/.test(q)
 const mandate=inMeeting&&!directed&&!noEvidence&&isStrategy(q)&&isProject(q)&&!entry&&!block&&!assumption
 if(isProject(q)&&!noEvidence&&!entry&&!block)h.update({sid:sid0,buyer,project:true,intent:'项目评估',previous:q,
   ...(mandate?{owner:'观澜' as const,topic:a0.s.name+' · 本地配套与新线招引',localGoal:true,mandate:q}:{})})
 let trial=req.trial
 if(!trial&&assumption){
   const n=raw.findLast(r=>r.kind==='年度可转'||r.kind==='待核口径')
   if(n?.value!=null&&buyer)trial={transfers:{[buyer]:n.value}}
   else if([preview.capacity,preview.gate,preview.transfers,preview.open,preview.plusPower,preview.supplement,preview.supplyPower,preview.plusSpace,preview.needPower,preview.needSpace,preview.supplySpace].some(n=>n!=null))trial=preview
   else if(!raw.some(r=>r.kind==='期间数量')&&numbers&&buyer&&!/承接|分流|分担|产能/.test(q)){
     const amt=q.match(/(\d+(?:\.\d+)?)\s*(?:吨|件)/)?.[1]
     if(amt)trial={transfers:{[buyer]:+amt}}
   }
 }
 const planLocked=mandate||!!req.intent||!!entry||block||!!trial||isPhone(q)||isContact(q)||isUpdate(q)||untitledProject||noEvidence
 const pendingAgent=directed??(entry||block?'知微':trial?'衡策':fresh.agent)
 const id=key()
 h.add({id,time:Date.now(),from:pendingAgent,text:'',stage:model&&!planLocked?'picking':'working'})
 let route=fresh,selected:Turn['selected']='rules'
 if(model&&!planLocked){
   try{
    await ask('select',pendingAgent,q,systemInfo(b,t),signal,value=>{
      if(!value.choice)return
      const pick=value.choice
      const intent=isFlow(q)?'区域联系':isProject(q)&&!isStrategy(q)?'项目评估':isStrategy(q)?'产业研判':isPlan(q)?'规划研究':pick.intent
      const resolved=subjects(b,q).length||b.sectors.some(s=>[s.name,...s.aliases].some(k=>q.includes(k)))||memo.sid?fresh.sid:b.sectors.find(s=>s.id===pick.sid)?.id??fresh.sid
      const org=b.orgs.find(o=>o.sid===resolved&&o.id===(fresh.org??pick.org))?.id
      const lead=intent==='一般问答'?pick.agent:roleFor(intent)
      route={agent:lead,sid:resolved,intent,org,tools:pick.tools}
      selected='model'
    })
   }catch{signal.throwIfAborted()}
 }
 signal.throwIfAborted()
 if(entry||block)route={...fresh,intent:'更新资料',agent:directed??'知微',tools:[]}
 if(trial)route={...fresh,intent:'项目评估',agent:directed??'衡策',tools:[]}
 if(isStudyQuestion(q)&&!entry&&!isFlow(q))route={...fresh,intent:'产业研判',agent:directed??'观澜',tools:['共生研判']}
 if(noEvidence)route={...fresh,agent:isFlow(q)||isProject(q)?'衡策':'知微',tools:isFlow(q)?['流空间']:[],intent:isFlow(q)?'区域联系':'资料检索'}
 if(directed){
   route.agent=directed
   if(directed==='衡策'&&memo.sid&&!isPlan(q)&&!entry&&!block&&!isFlow(q)&&!isSite(q)&&!isContact(q)&&!/资料|原话|访谈|纪要/.test(q)&&!isPhone(q))route.intent='项目评估'
 }
 if(reviseFlow&&!entry&&!block&&!trial)route={...route,agent:directed??'衡策',intent:'区域联系',tools:['流空间']}
 if(utilityOnly(q)&&!entry&&!block&&!isFlow(q)&&!isPhone(q)&&!isUpdate(q)&&!isContact(q)){
   route.intent='园区配套'
   route.agent=directed??'衡策'
 }
 const sid=route.sid,a=assess(b,sid)
 const projected=route.intent==='项目评估'||isProject(q)
 const crossProject=projected||previousProject
 const records=req.trial&&req.trialRecords?req.trialRecords:[...dataFor(h.state().records,t.id,sid),...evidence]
 if(evidence.length)h.records(evidence)
 const priorGeo=t.turns.flatMap(r=>r.tools??[]).findLast(c=>c.type==='流空间')?.frame.geo
 const frame:Frame={sid,query:q,org:route.org,intent:route.intent,records,at:Date.now(),trial,allocated:req.allocated,countywide:generalUpdate||untitledProject||noEvidence,
    geo:geoFor(q,route.intent==='区域联系'?priorGeo:undefined)}
 const x=estimate(b,frame)
 const isAllocation=entry?.kind==='买方分配'||entry?.kind==='交付回执'
 const assigned=!!memo.assignment&&/回执|已完成|反馈|交付|结果|核验|签收/.test(q)
 const noCall=paused||!!entry||!!trial
 const guard=tiedAnswer(b,frame,evidence,block,memo.intent)
 const lead=route.agent
 const task: {agent:Agent,tools:Tool[],role:string,reason?:string,exact?:string}[]=[]
 const add=(agent:Agent,tools:Tool[],role:string,reason?:string,exact?:string)=>task.push({agent,tools:distinct(tools),role,reason,exact})
 const report=x.a.bottleneck||x.a.slow.length>1
 const collaboration=inMeeting&&(!directed||/一起|协作|会商|请.*再|分别|转给|交给|联合|接力/.test(q))
 const localFocus=/存量|本地配套|全县|协作|园区共生|共享|补链|共同|发展方向|提升|优先/.test(q)
 const intent=route.intent
 const mixed=collaboration&&(report||mandate)&&intent==='产业研判'&&!isStudyQuestion(q)&&(localFocus||isProject(q))&&!/只查|只要|只看|只想|不必会商|单独/.test(q)
 const goalsForJob=toolsFor(route,frame)
 const requiresNumbers=isAllocation||entry?.kind==='年度可转'||!!entry?.invalidates
 const jointProject=mixed&&(isProject(q)||/方案|配套率|招商|存量|新建|比较/.test(q))
 const lastCalc=t.turns.findLast(v=>v.minute?.sid===sid&&v.minute.order&&!v.minute.trial&&v.stage==='complete')
 const priorCalc=lastCalc?.minute?.order
 const repeat=priorCalc&&priorCalc.remaining===x.remaining&&priorCalc.assigned===x.assigned&&priorCalc.gate===x.a.threshold
 const recalc=collaboration&&crossProject&&requiresNumbers&&!req.simulation&&lead!=='衡策'&&!repeat
 const confirmSplit=(isAllocation&&(entry?.accepted||!repeat))||assigned
 const respondToLocal=collaboration&&lead!=='观澜'&&(confirmSplit||entry?.kind==='打样结果'&&(!memo.review||entry.days!=null)||entry?.kind==='供应意向'&&!memo.review||(requiresNumbers&&crossProject&&report&&x.clearance&&!memo.review))
 if(generalUpdate||untitledProject||noEvidence&&!isFlow(q)){
   const names=b.sectors.map(v=>v.name)
   const inventory='目前有'+names.join('、')+'的产业档案。'
   add(lead,['地方档案'],'先核对可用的产业资料。',undefined,
     generalUpdate?inventory+'这次更新哪一家企业？可以直接拖入走访纪要，或把原话贴在这里。':
     noEvidence?'这个行业还没有可测算的本地项目档案。'+inventory+'请补充项目方、拟建规模和目标买家的材料。':
     '要研判哪个项目？'+inventory+'也可以直接上传项目建议书。')
 }else if(entry||block){
   add(lead,['地方档案'],'只说明刚才这份补充的来源与口径。不要复述上一次建议。',undefined,guard)
   if(recalc){
     const reason=isAllocation?x.conflict?'分配超出订单池，查验对应买方':('买方确认分配 '+num(entry.value)+' '+a.s.unit+'，重算新线余量'):
       entry?.kind==='年度可转'?('全年可转意向 '+num(entry.value)+' '+a.s.unit+'，复核约谈线'):'剔除失效口径，重算新线余量'
     add('衡策',['订单测算'],'独立给出项目决策。点明本次依据和改判条件。',reason)
   }
   if(respondToLocal){
     const reviewer=isAllocation?(x.conflict?'先查清分配对应哪家买方，再更新本地配套情况。':entry?.accepted?'这批已有交付依据，可以跟进复购。要判断本地配套是否持续，还得看下一批的采购和履约记录。':'这批需求已经明确留给本地企业。先跟踪首批验收和实际付款，再看下一轮采购有没有继续留在县内。'):''
     const sample=entry?.kind==='打样结果'&&entry.days!=null?'本次'+(entry.batches?num(entry.batches)+' 批':'试样')+'用时 '+num(entry.days)+' 天。'+(a.targetAvg!=null&&entry.days<=a.targetAvg?'达到了 '+num(a.targetAvg)+' 天的时间目标。':'交期还需核对。')+(entry.passed?'下一步查大货准入和实际采购。':'还要核实质量验收和采购情况。'):''
     const capacity=report&&a.batchHours.n&&a.slots.n?num(a.slow.length)+' 家企业的'+a.s.process+'平均要 '+num(a.waitAvg)+' 天，目标是 '+num(a.targetAvg)+' 天。'+a.provider?.name+'下月可协调 '+num(a.slots.n)+' 小时，按每批 '+num(a.batchHours.n)+' 小时，最多可排 '+Math.floor(a.slots.n/a.batchHours.n)+' 批。建议各先试一批，复核交期和质量，再看能否转成持续采购。':''
     add('观澜',isAllocation?['产业园区']:report?['共享排产','产业园区']:['产业园区','产业排序'],'只从地方发展角度说明实际瓶颈和验证办法。不要重报新线数量。',isAllocation?(x.conflict?'先核订单池来源':entry.accepted?'交付已有凭证，核对后续采购':(x.clearance?'仍可初谈':'暂缓新线')+'，核对本地实际交付'):'核对存量企业的承接条件',reviewer||sample||capacity||undefined)
   }
 }else if(mixed){
    const planning:Tool[]=goalsForJob.includes('共生研判')?['共生研判']:[]
    const numberRows=a.slow.map(w=>w.org.name+' '+num(w.current)+' 天').join('、')
    const delay=numberRows?numberRows+'，目标 '+num(a.targetAvg)+' 天。':''
    const askOrder=jointProject&&lead!=='衡策'
    const gap=x.unknown
    const checkBuyer=!!gap&&jointProject&&lead!=='知微'
    add(lead,['规划依据','产业排序',...planning],
      '你主持这一议题。用一句话说清本地发展目标和多家企业的共同困难，再提出最能分辨两种方案的问题。'+
      (askOrder?'衡策将比较存量设备和新线，不提前下招商结论，也不替衡策报数。':'')+'限75字。')
    if(askOrder){
      const localWork=a.provider&&a.slots.n&&a.batchHours.n&&report
      const role='负责项目判断。比较新线和本地协作。'+(checkBuyer?'下一位知微会查'+gap?.org.name+'的原始口径，你只说明现有设备能先做什么，不能认作已分流。':'说明哪条证据会改变判断。')
      add('衡策',['订单测算',...(localWork?['共享排产' as const]:['产业园区' as const])],role,
         report?'为缩短'+a.s.process+'周期，比较新线和现有设备':'按本地配套目标测算新线是否值得引进')
    }
    if(checkBuyer&&gap){
      const firm=gap.org.name
      const gross=gap.gross.n!=null?'另有 '+num(gap.gross.n)+' '+a.s.unit+' 的外协记录，':'只有一笔外协记录，'
      const need=x.delta<0?'达到约谈线还需要 '+num(-x.delta)+' '+a.s.unit+'。':''
      add('知微',['地方档案'],'核实缺失买方的原始统计口径。',firm+'哪部分需求能转到本地？',
        firm+gross+'还没剔除指定采购和锁定合同，暂未计入。'+need+'未来一年能自由转给本地的有多少？')
    }else if(!jointProject&&lead!=='知微'&&report){
      add('知微',['地方档案'],'交叉核对多家企业的走访反馈。','核实 '+a.slow.length+' 家企业的'+a.s.process+'用时',delay+'已将各家企业的交期和需求分开记录。')
    }
 }else{
    add(lead,goalsForJob,noEvidence?'本地没有此行业的专属企业档案，只能分层比较城市联系。不得评价项目落地适配，明确缺少行业证据。':'根据工具直接回答当前委托。')
 }
 const mapped=entry?.org&&x.rows.some(r=>r.org.id===entry.org)?entry.org:buyer
 const deciding=task.some(job=>job.agent==='衡策'&&job.tools.includes('订单测算'))
 const continuation=!!(entry||block||trial||assigned||previousProject&&(deciding||/继续|跟进|复盘|交办|回执|刚才/.test(q)))
 const brief={b,t,x,frame,lead,strategy:mixed,continuation,project:!frame.countywide&&(jointProject||crossProject||deciding),entry,stopped:block}
 const agenda=agendaFor(brief)
 h.update({sid:frame.countywide?undefined:sid,org:frame.countywide?undefined:route.org,buyer:frame.countywide?undefined:mapped,intent:entry||block?memo.intent??'更新资料':intent,project:!frame.countywide&&(crossProject||deciding),noCall:paused,
   ...agenda,mandate:mixed?q:continuation?memo.mandate:undefined,focus:lead,previous:q,review:assigned||isAllocation||task.some(job=>job.agent==='观澜')||!!memo.review&&sid===memo.sid})
 const previousText=t.turns.slice(-6,-1).filter(r=>r.text&&!r.docs?.length&&r.stage!=='interrupted').map(r=>r.from+'说「'+r.text.slice(0,160)+'」').join('\n')
 let passed='',priorId=''
 for(const [index,job] of task.entries()){
   signal.throwIfAborted()
   const turnId=index===0?id:key()
   const prior=task[index-1]
   const resumeFrom=continuation?t.turns.findLast(v=>v.from!=='系统'&&v.from!=='我'&&v.stage!=='failed'&&v.from!==job.agent&&v.tools?.some(c=>c.frame.sid===sid)):undefined
   if(index)h.add({id:turnId,time:Date.now(),from:job.agent,text:'',stage:'working',relation:job.reason,
      handoff:{source:prior.agent,id:priorId,detail:job.reason??'依据上一项结果继续'}})
   else if(inMeeting&&resumeFrom&&(entry||block)&&resumeFrom.from!=='我'&&resumeFrom.from!=='系统'&&t.turns.filter(m=>m.from!=='我'&&m.from!=='系统').at(-1)?.id===resumeFrom.id){
     h.edit(turnId,{handoff:{source:resumeFrom.from,id:resumeFrom.id,detail:entry?.kind==='期间数量'?'按纪要核实统计周期':isAllocation?'核对买方、分配量和大货准入':block?'停止回访，改用现有材料':'核对新补充的原始依据'}})
   }
   priorId=turnId
   const calls:ToolCall[]=[]
   const checking=mixed&&job.agent==='知微'&&job.tools[0]==='地方档案'
   const gap=checking&&jointProject?x.unknown:undefined
   const scope={...frame,org:gap?.org.id??entry?.org??frame.org}
   const operation=checking
     ?gap?'核对'+gap.org.name+'的外协记录和全年可转量':'交叉核对'+a.slow.map(r=>r.org.name).join('、')+'的'+a.s.process+'时间'
     :activity(b,scope,job.tools)
   h.edit(turnId,{from:job.agent,stage:'working',selected,activity:operation})
   for(const type of job.tools){
     signal.throwIfAborted()
     h.edit(turnId,{pending:type})
     // Yield to input between local computations. No timing is synthesized for these calls.
     const scheduler=(globalThis as typeof globalThis & {scheduler?:{yield?:()=>Promise<void>}}).scheduler
     if(scheduler?.yield)await scheduler.yield()
     signal.throwIfAborted()
     try{
       const call=runTool(b,scope,type)
       if(checking&&type==='地方档案'){
         const refs=gap?distinct([...gap.refs,...gap.gross.refs,...gap.open.refs]):distinct(a.slow.flatMap(r=>r.refs))
         call.frame.refs=refs
         call.title=gap?gap.org.name+' · 走访原始记录':'企业走访交叉核验'
         call.summary=gap?(gap.gross.n!=null?'外协总量 '+num(gap.gross.n)+' '+a.s.unit+' · ':'')+'全年可转量待核':a.slow.map(r=>r.org.name+' '+num(r.current)+' 天').join(' · ')
         call.detail=b.facts.filter(f=>refs.includes(f.id)).map(f=>f.source+'：'+f.quote).join('\n')
       }
       calls.push(call)
       h.edit(turnId,{tools:[...calls],pending:undefined})
       if(type===job.tools[0]||isFlow(q)&&type==='流空间'||/园区|分流|流向|打样协作/.test(q)&&type==='产业园区'||isSite(q)&&type==='承载条件'&&!isProject(q))h.show(call)
     }catch{
       calls.push({id:key(),type,title:type,frame,summary:'本次查询未完成',detail:'未取得结果',error:'暂时没有结果，请重新查询。'})
       h.edit(turnId,{tools:[...calls],pending:undefined})
     }
   }
   const decision=index===task.length-1?decide():undefined
   const estimateText=job.agent==='衡策'&&calls.some(c=>c.type==='订单测算'&&!c.error)?x.note:''
   const line=x.a.s.line,unit=x.a.s.unit
   const region=job.tools.includes('流空间')&&frame.geo?cityEvidence(frame.geo):undefined
   const site=job.tools.includes('承载条件')&&intent==='园区配套'
   const siteReply=site?(trial?'按这次试算，':'')+(x.a.blocked.length?'现有条件还接不住。':x.a.unclear?'园区余量需要核实。':'两项条件都能满足。')+x.a.resources.map(r=>{
     const unit=r.m==='power'?' kVA':' ㎡'
     return (r.m==='power'?'配电':'厂房')+'可用 '+num(r.available.n)+unit+'，需要 '+num(r.need)+unit+'，'+(r.rest==null?'余量待核':r.rest<0?'还缺 '+num(-r.rest)+unit:r.rest>0?'剩余 '+num(r.rest)+unit:'正好够用')+'。'
   }).join(''):''
   const regionalFinding=region?.conclusion||siteReply
   // Quantitative classification is computed from the same inputs as the
   // opened card. Its county ratio cannot establish any firm's productivity.
   const diagnostic=calls.find(c=>c.type==='共生研判'&&!c.error)
   const study=diagnostic&&calls.length===1&&!/公式|四型|四种|阈值|临界|误判|来源|出处|依据|边界|报告|怎么判|理论|为什么|如果|假设|试算|改成|模型/.test(q)
    ?traceCounty(b,{sid,intent:'study',tools:['算县域分型'],countyTrial:diagnostic.frame.trial?.countyTrial},a):undefined
   const category=study&&!study.condition&&study.d.kind!=='待定'?study.d:undefined
   const localStudy=category?(b.demo?'按模拟样本，':'')+b.area+'初判为'+category.kind+'。'+
     (category.factor==='ability'?'规上企业数从 '+num(category.data.firmStart)+' 家增至 '+num(category.data.firmEnd)+' 家，GDP 与规上企业数之比的年均对数变化为 '+coefficient(category.capacity)+'。':study!.reading):''
   const finding=regionalFinding||localStudy||(estimateText?(trial?'按本次试算，':'')+(x.a.lead?.name??'该项目')+'的'+line+(x.clearance?'值得初谈。':x.conflict?'先核对分流口径。':x.a.blocked.length?'要先补足园区条件。':'建议暂缓正式约谈。')+
      (x.assigned?'从 '+num(x.pool)+' '+unit+' 中扣除'+(trial?'假设分流':'买方已分配的')+' '+num(x.assigned)+' '+unit+'，还可争取 ':x.verified<x.pool?'计入可转意向后，合计 ':'目前可计 ')+
      num(x.remaining)+' '+unit+'，'+(x.delta===0?'刚好达到约谈线':x.residual.replace('约谈线',' '+num(x.a.threshold)+' '+unit+'的约谈线'))+'。':'')
   const stamp=(reply:string)=>minuteFor(brief,job.agent,calls,reply)
   h.edit(turnId,{minute:stamp(job.exact||finding),...(finding?{finding}:{})})
   const evidenceText=calls.map(c=>c.title+'。'+c.detail).join('\n')
   const sharedText=job.agent==='观澜'&&x.a.provider?x.a.provider.name+'的机时需另核实能否转成可持续采购。'+
     (x.assigned?'已分配 '+num(x.assigned)+x.a.s.unit+'。不等于复购。':'还没有确认的买方分配，不能扣量。'):''
   const context=join([
     '本地演练档案。'+b.area+'，目标为'+goals[focusGoal(b)].label+'。当前任务是'+intent+'。'+job.role,
     job.tools.includes('共生研判')?'只答本轮县域诊断，首次只给出初判、变化和一项优先核查的问题。按模拟样本作答，GDP 与规上企业数的比值是地区指标，不推断任何单户产量或园区因果效应。用户未点名具体企业时不列企业。不要复述其他工具的结论。除非要求详细解释，限90字。':'',
     regionalFinding?'只做一个具体的线索核验建议，不需要讲解指标。技术指标叫联合专利联系强度，绝不说成指数。人口指标才叫指数。':'',
     projected&&trial?'本次只是试算，不更新资料。':'',
     '优先采用当次证据与确定结论。'+estimateText+sharedText,
     mixed&&job.agent==='衡策'?'本地协作和订单核验分开，项目结论已显示。只用一句话解释本地设备可先验证什么，最终仍要等实际采购。':'' ,
     localStudy?'分型已由工具算出并在上方展示。只写下一步可执行的调查建议，优先核查“'+category?.focus+'”。不解释分类、不分析单户产出、不重复数值。':site?'系统已直接展示本次条件核算「'+siteReply+'」。仅用一句话给当前项目的具体核查动作，说明向谁确认供电或厂房的哪个条件。不重复数字，不谈订单或试单。':regionalFinding?'系统已经直接展现以下区域结论「'+regionalFinding+'」。接下来仅说明值得调查的证据和建议动作，不能再次排序、比较强弱或复述任何数字。严格区分地域和方向，不说成招商意向。限70字。':finding?'本轮的测算结论是「'+finding+'」。这个结论已直接呈现。你的回复只负责给一个新建议，用两句短句说明向哪家企业索取什么材料，或需要验证的交付条件。不得出现任何数字，不重复结论、总数、缺口或门槛，也不要重新判断谈不谈。可转意向已计入初谈情景，采购凭证用于正式签约前复核。控制在60字以内。':'',
     decision?'待负责人决定的事项是“'+decision.title+'”。下方已有单独的选择卡，无需复述、要求确认或说已经执行。':'',
     '当次工具结果：'+evidenceText,
     guard?'新证据的约束：'+guard:'',
     passed?'同事刚提供的依据：'+passed:'',
     !req.docs?.length&&previousText&&!finding&&!entry?'此前对话，仅作背景。'+previousText:'',
     noCall?'不拨打电话，不主动提出回访。':'',
     !frame.org&&intent==='更新资料'&&!entry?'请负责人提供需要更新的企业名或走访附件，未收到数据，不要声称完成更新。':''
   ])
   const fallback=job.exact||(localStudy?category!.focus.replace(/。$/,'')+'。'+category!.notes.question:site?'请园区运营方确认预留容量与实际交付日期，再和项目方核对分期计划。':regionalFinding?'按相同的地区和统计期补查企业清单、合作项目与实际需求，再核实接洽意愿。':finding?(x.unknown?'请核对'+x.unknown.org.name+'扣掉指定供方和锁定合同后的全年可转量，不能按历史外协总量计算。':x.a.blocked.length?x.a.support+'。先核对可以交付的时间。':'可转意向还要用排产材料和采购凭证核实，签约前需另查批量交付条件。'):fallbackText(b,frame,job.agent,calls,estimateText,entry,report))
   let answer=''
   if(model&&!job.exact){
    h.edit(turnId,{stage:'writing'})
    try{
      // When the tool has already answered the quantitative question, ask
      // for one next action. Do not ask the model to calculate it again.
      const followUp=localStudy?'怎样核查'+category!.focus.replace(/先查|。/g,'')+'？只说先查什么，再给出一个具体的企业访谈问题。不要复述诊断。':region?.conclusion?'为核实刚才的区域判断，下一步向谁查什么材料？只给一条可执行的核实建议，不重复比较结论。'
        :site?'还需要园区运营方确认哪个具体交付条件？只给一条核查建议。'
        :finding?'根据刚完成的测算，下一步最值得核对的一件事是什么？请直接说明对象和材料。':''
      await ask('answer',job.agent,followUp||q,followUp?'原始委托「'+q+'」。\n'+context:context,signal,packet=>{
        if(!packet.delta)return
        answer+=packet.delta.replace(/[；;]/g,'。')
        answer=answer.replace(/\n{2,}/g,'\n').replace(/(联合专利|技术联系)(?:强度)?(?:是|为|用|按|属于|采用)(?:一个)?指数/g,'技术流采用联合专利联系强度')
        h.edit(turnId,{text:answer,mode:'deepseek'})
      })
      signal.throwIfAborted()
      if(!answer.trim())throw Error('empty')
    }catch{
      signal.throwIfAborted()
      if(answer.trim()){
        h.edit(turnId,{stage:'interrupted',mode:'deepseek'})
        const rest=key()
        h.add({id:rest,time:Date.now(),from:job.agent,text:fallback,stage:'complete',mode:'fallback',decision,relation:'连接中断，按本地依据续答'})
        passed=join([passed,fallback])
        continue
      }
      h.edit(turnId,{mode:'fallback'})
      answer=fallback
    }
   }else{
      answer=fallback
      h.edit(turnId,{mode:req.simulation?'simulation':'rules'})
   }
   signal.throwIfAborted()
   passed=join([passed,job.agent+'：'+finding+answer.slice(0,240)+'\n交接依据：'+calls.map(c=>c.summary).join('；')])
   h.edit(turnId,{text:answer,stage:'complete',minute:stamp(job.exact||finding||answer),decision})
 }
 function decide():Choice|undefined{
   if(trial||assumption||frame.countywide)return
   if(evidence.length&&!req.simulation){
     if(entry?.kind==='期间数量'||entry?.kind==='待核口径')return
     return {kind:'save',title:'将这份补充存入地方档案？',hint:'保留原话和口径，供其他会话引用。当前会话已可使用。',recordIds:evidence.map(v=>v.id)}
   }
   if(isStudyQuestion(q))return
   if(!paused&&(intent==='回访准备'||(projected&&!!x.unknown&&!a.blocked.length)||mixed&&!!x.unknown)){
      const who=(intent==='回访准备'&&a.orgs.find(o=>o.id===route.org))||x.unknown?.org||a.rows[0]?.org
      if(!who)return
      return {kind:'call',org:who.id,title:'向'+who.name+'核实'+(who.id===x.unknown?.org.id?'全年可转量':'交付情况')+'？',hint:(who.person||'企业对接人')+' · 仅进行模拟回访，随时可接管'}
   }
   if((intent==='产业研判'||/交办|跟进|核实存量|下一步/.test(q))&&a.provider&&!memo.assignment&&report){
     return {kind:'assign',title:'交办园区核对'+a.provider.name+'的承接条件？',hint:'核对大货准入、买方分配和交付周期。仅在本机建立交办记录。',org:a.provider.id}
   }
 }
}

function fallbackText(b:Book,f:Frame,agent:Agent,calls:ToolCall[],estimateText:string,entry:Evidence|undefined,common:boolean){
 const a=assess(b,f.sid),pick=(k:Tool)=>calls.find(c=>c.type===k&&!c.error)
 if(pick('流空间'))return pick('流空间')!.detail
 if(estimateText)return estimateText
 if(f.intent==='联系人')return textsFor(b,f).list.join('\n')||'没有查到对应的联系人。'
 if(f.intent==='更新资料'&&!entry)return '可以直接拖入走访纪要，或告诉我要更新哪家企业、哪一项数据。我会对照原档案，保留原话和统计周期。'
 if(pick('共生研判'))return pick('共生研判')!.detail
 if(agent==='观澜'&&common&&a.provider)return a.s.name+'的共同约束是'+a.s.process+'。'+a.slow.map(r=>r.org.name+'需 '+num(r.current)+' 天').join('，')+'，目标是 '+num(a.targetAvg)+' 天。先核对'+a.provider.name+'的机时与大货资格，再看试单是否带来持续采购。'
 if(agent==='观澜'&&pick('产业排序'))return council(b).summary
 if(pick('承载条件'))return pick('承载条件')!.detail
 if(pick('地方档案')){
    const m=textsFor(b,f)
    return [...m.notes.slice(-1),...m.lines.slice(0,2)].join('\n')||m.list.join('\n')||'档案中没有找到这条记录。'
 }
 return calls[0]?.detail.slice(0,310)??'我可以核对地方档案、比较招商条件，或梳理产业发展重点。请告诉我具体产业、企业或待研究的问题。'
}
