import {useRef,useState,useLayoutEffect,useEffect,useMemo}from'react'
import {Paperclip,ArrowUp,BookOpen,Volume2,FileText,ClipboardCheck,Clock3,Phone,Check,X,Square,Undo2,PencilLine,MessageCircle,Search,MapPin,NotebookPen,AudioLines,Layers2,ChevronDown,Archive,RotateCcw,FileSearch,History}from'lucide-react'
import {Context,useDesk}from'../store.tsx'
import type {CallData}from'../store.tsx'
import {Call,type CallBridge}from'../Call.tsx'
import {Type,Prose}from'../Type.tsx'
import {Button,IconButton,Mark}from'../ui.tsx'
import {Emblem}from'../strategy/Emblems.tsx'
import {FactReplay}from'../Replay.tsx'
import {materialSound}from'../sounds.tsx'
import {prepareLinks}from'../atlas/snapshot.ts'
import {num,pct,mmdd,label,displayValue,unique,today}from'../../shared/format.ts'
import {minute,minuteDrafts,noteText,readsAsHypothesis,reportsQuantity,type Hearing}from'../../shared/hearing.ts'
import {direct,tryOpen,releaseTrial,designatedOrders}from'../../shared/dispatch.ts'
import {localPlan,runTools}from'../../shared/agent.ts'
import {council}from'../../shared/council.ts'
import {assess,diagnose}from'../../shared/analysis.ts'
import {goals,focusGoal}from'../../shared/planning.ts'
import {asNumber,takeNotes,interviewLedger,makeDraft}from'../../shared/extract.ts'
import {taskDraft,purchaseDraft}from'../../shared/plans.ts'
import type {Book,SourceTool,Dialogue,Turn}from'../../shared/types.ts'
import {invoke,takeMinute}from'../work/dispatch.ts'
import {checkRestriction}from'../work/release.ts'
import {Field}from'./Field.tsx'
import {agendaPreview,requestedGoal}from'./PrioritySwitch.tsx'
import {SharedWork}from'./Outcome.tsx'
import {PressRoom,type PressPlan,type OnDesk}from'../press/PrintRoom.tsx'
import {Receipts,sampleRecords,type ReviewState,type ReceiptBridge}from'../press/Receipt.tsx'
import {proposal}from'../../shared/mandate.ts'
import './follow.css'
import {ThreadLog}from'./ThreadLog.tsx'
import {allowed,readAttachment} from './attachment.ts'
import {requestedResource,uniqueLine,finding,decision,missionTitle,missionReason,research,geography,localResearch,evidencePack,type Sheet,type ObjectView}from'./record.ts'
import './conversation.css'

const hasPaper=/(?:我有|我这里有|我拿到|发来|收到|带来|(?<!更)新|有份|有一份|看一下|看下|补充|有个|给你|我这有|先读|先看|一份).{0,9}(?:纪要|笔记|材料|新反馈|走访记录|会议记录|资料|原话)|先别打|先不打|不要打|先不要打|不用打|先别回访|暂不回访|别打了/
const cityRequest=/去哪里找|去哪找|在哪(?:里)?找|往哪(?:里)?找|哪里找|哪里去找|从哪(?:里)?找|去哪个城市|去哪个地方|去哪里招|去哪招|往哪(?:里)?跑|选哪个城市|哪[个座]城|先跑哪|去哪对接|流空间|看.{0,3}地图|武汉.{0,6}鄂州|鄂州.{0,6}武汉|先去武汉|先去鄂州|从哪[里儿]?招|该去哪|找谁谈|找谁对接|找谁聊|去哪里谈/
const whyPriority=/为什么.{0,9}(?:先|本期|优先|配套|规划|这件|排在)|为什么要抓|为何.{0,7}优先|本期.{0,3}目标|产业发展|产业研判|本地配套率|县域|共生研究|产业规划|地方规划|谁让|任务从哪|优先级|优先任务|先抓什么|看规划/
const inspectSource=/核对.{0,8}(?:资料|原文|记录|原话)|这条资料|原话是什么|看.{0,5}原文|看.{0,5}记录|查.{0,5}档案|看原话|原始记录|更新.{0,12}(?:资料|档案)|查一下.{0,6}资料|帮我核一下|查资料|核实资料|信息助手/
const accepted=/^(好|好的|行|可以|同意|没问题|嗯|就这样|开始|确认|去吧|可以的|你来|好啊)[。！!]*$/
const processRecord=/确认(?:无误|原话|这些|这条|记录|入库|纪要|并|保存|采用|更新|提交|吧)|就按(?:这|原话|纪要)|核对无误|没问题.*存|可以入库|入库|保存并|记下来|录入档案|按原话保存/
const stopWord=/先别|先不|暂不|不要|不用|先停|先暂停|暂停一下|等一下|等会|等等|不许|别再/
const byId=(x?:Sheet)=>x?.id??''
const reasonText=(s:string)=>s.replace(/[。！\s]+$/,'')
type OrderView={goal:string,replies:Sheet[],question:string,note:string,source:string,version:string,annual?:boolean,topic?:string,paused?:boolean,order?:string,outcome?:string,stamp?:number}
const session=new Map<string,OrderView>()
const remember=(key:string,state:OrderView)=>{
 state.stamp=Date.now()
 session.set(key,state)
 const copy=JSON.stringify(state)
 // These are local demonstration books. Keep the whole turn, including
 // snapshots of the actual tools, through refresh and closing a tab.
 try{localStorage.setItem(key,copy)}catch{
   try{sessionStorage.setItem(key,copy)}catch{}
 }
}
function read(key:string):OrderView|undefined{
 const log=[session.get(key)]
 for(const source of ['localStorage','sessionStorage'] as const){
   try{
     const item=JSON.parse(window[source].getItem(key)??'null')
     if(item?.replies?.length)log.push(item)
   }catch{}
 }
 return log.filter((item):item is OrderView=>!!item).sort((x,y)=>(y.stamp??0)-(x.stamp??0))[0]
}
function restore(rows:Sheet[]):Sheet[]{
 return rows.map(r=>r.job?.state==='working'?{...r,job:{...r.job,state:'stopped'},stopped:!r.line,relay:false}:r)
}
function Numbered({text}:{text:string}){
 return <Prose>{text.split(/([0-9][0-9,.]*\s*(?:%|吨|件|天|小时|家|kVA|批|平方米)|“[^”]+”|「[^」]+」)/g).map((s,i)=>i%2?<strong key={i}>{s}</strong>:s)}</Prose>
}
function priorityReply(b:Book,h:Hearing,user?:string):Sheet{
 const {p}=h,{a}=p
 const d=diagnose(a)
 const current=council(b).rows[0]
 if(current&&current.sid!==a.s.id&&!/包装|约谈|江城/.test(user??'')){
   const copy=proposal(b,current.sid)
   return {...agendaPreview(b,focusGoal(b),user??'本期先抓什么？'),detail:copy.reason}
 }
 const target=goals[focusGoal(b)].label
 const basis=d.growth!=null&&d.shareBefore.n!=null&&d.share.n!=null?'产值'+(d.growth>0?'涨了 ':'变动 ')+pct(d.growth)+'，本地配套率从 '+pct(d.shareBefore.n)+' 变到 '+pct(d.share.n)+'。':''
 const head='本期要'+target+'。'+basis
 const study=a.study
 const basisForType=study.kind==='待定'?'县域统计还不够。':
   study.factor==='flow'?'规上企业数没有增长，人口净流均值'+(study.kind==='过流型'?'为正':'非正')+'，初判为'+study.kind+'。':
   '规上企业数在增长，GDP 与企业数之比的年均对数变化'+(study.kind==='共生型'?'为正':'非正')+'，初判为'+study.kind+'。'
 const detail=h.directTrial?a.slow.length+' 家买家都在等'+a.s.process+'，先试共用设备，看交期能否压到 '+num(a.targetAvg)+' 天。':basisForType+(a.slow.length?'已有 '+a.slow.length+' 家反映'+a.s.process+'慢。':'')+'先查订单为什么外流，再决定是否招新线。'
 return uniqueLine({user,object:'policy',intro:'我把地方规划、县域初判和这几家企业的反馈放在一起看。',job:{kind:'plan',name:'规划与产业研判',detail:a.study.kind+'初判 · '+a.slow.length+' 家企业反映'+a.s.process+'慢'},line:head,detail,summary:head,proof:[...d.refs,...a.slow.flatMap(w=>w.refs)],ref:h.purpose.policy[0]?.id,lookup:runTools(b,{...p.q.plan,tools:['查规划与任务','看产业联系']},user||head)})
}
function sourceReply(b:Book,h:Hearing,user?:string):Sheet{
 const {p,receipt,gate}=h
 const f=receipt??gate
 return uniqueLine({user,object:'quote',ref:f.id,job:{kind:'file',name:'核对企业原始档案',detail:p.a.rows.length+' 家买家 · '+p.buyer+' · '+mmdd(f.date)},proof:[...p.row.refs],line:receipt?'找到了'+p.buyer+'的'+(receipt.interview?'回访原话':'补充记录')+'。年可转量是 '+num(p.row.amount,3)+' '+p.unit+'，'+(receipt.trust==='verified'?'已经核实。':'目前按一方陈述保留。'):
  '比对了 '+p.a.rows.length+' 家买家的资料。'+p.buyer+'去年有 '+num(p.gross)+' '+p.unit+' 外协，没分清哪些能自己决定。',
  detail:receipt?'要核实这笔意向，我需要一份同口径的排产表或采购单。':'只缺这家未来一年的可转量。我可以先读新纪要，不耽误其余企业。',
  summary:p.buyer+' · '+mmdd(f.date)+'的'+(receipt?'补充记录':'走访原文'),lookup:runTools(b,{...p.q.plan,org:p.row.org.id,tools:['查本地记录','查证据缺口']},user??'核对本地企业资料')})
}
function recap(b:Book,h:Hearing):Sheet{
 const a=h.p.a,order=council(b).order
 const first=b.sectors.find(x=>x.id===order[0])!
 const rows=a.result?.outcome?.deliveries
 const other=assess(b,first.id)
 const deficit=other.blocked[0]
 const done=!!a.impact
 const title=done?(a.impact?.met&&a.impact.quality?'这次试单过关了。':'试单还没完全过关。')+'平均交期从 '+num(a.waitAvg)+' 天变成 '+num(a.result?.outcome?.days)+' 天。':a.pilot?'共享试单已交给'+a.pilot.owner+'。'+mmdd(a.pilot.due)+' 前核对交样时间和验收结果。':'三家企业都在等打样。'
 const detail=done?(first.id!==a.s.id?'下一项建议先办'+first.name+'。'+(deficit?'园区还缺 '+num(-deficit.rest!)+' '+(deficit.m==='power'?'kVA':'㎡')+'。':'')+a.s.name+'还要跟踪首张本地采购单。':(a.impact?.note??'先核对订单和样袋质量。')):'要查每一批有没有按时通过验收。'
 return uniqueLine({object:done?'done':'pilot',job:{name:done?'核对回单与任务排序':'共享试单排期',detail:done?(rows?.length??0)+' 批回单 · 平均 '+num(a.result?.outcome?.days)+' 天':(a.pilot?.participants?.length??0)+' 批样袋 · '+(a.provider?.name??'本地服务方'),kind:'task'},line:title,detail,summary:title,version:h.latest.id,proof:a.result?.refs??a.pilot?.refs})
}
export function Conversation({h}:{h:Hearing}){
 const desk=useDesk()
 const {b,route,show,save,busy,go,update,toast,panel}=desk
 const {p,task,receipt}=h
 const {a,q,unit}=p
 const key='mz-dialog2/'+b.id+'/'+q.id
 const heading=missionTitle(b,h)
 const issue=task?.last.id??'initial'
 const [start]=useState(()=>{
   const memory=read(key)
   const previous=restore(memory?.replies??[])
   const previously=memory?.goal===issue?memory:undefined
   const supplied=route.focus==='minute'?noteText(takeMinute(b.id+'/'+q.id)):''
   const role=whyPriority.test(heading)?'policy':inspectSource.test(heading)?'quote':'meet'
   const continuation=!!previously?.replies.length
   const newRequest=!continuation&&!!task?.last.questionFromUser
   const sendOpening=newRequest&&route.focus!=='minute'&&(
     !!requestedGoal(heading)||cityRequest.test(heading)||!!requestedResource(heading)&&/流|往来|找|联系/.test(heading)||
     /假如|假设|试算|先按|为什么是|为什么要有|门槛/.test(heading)||!!receipt)
   const first:Sheet=uniqueLine({user:heading,object:'project',intro:missionReason(b,h),line:'',summary:goals[focusGoal(b)].label,proof:[...a.capacity.refs,...a.gate.refs],
      job:{name:'档案与订单测算',detail:p.lead+' · '+a.s.line,kind:'calc',state:'working'}})
   const direct=continuation||!!receipt||role!=='meet'||route.focus==='minute'
   let initial:Sheet[]=continuation?previous:receipt?[uniqueLine({...decision(h),user:heading,job:{kind:'calc',name:'查阅最新研判',detail:p.buyer+'已回报年可转量'}})]:
      role==='policy'?[priorityReply(b,h,heading)]:role==='quote'?[sourceReply(b,h,heading)]:[first]
   if(continuation&&previously?.version!==h.latest.id){
      // A correction from the archive can arrive while the case is closed.
      const changed=receipt?decision(h):finding(b,h)
      initial=[...previous,uniqueLine({...changed,intro:'你离开这项委托后，企业档案有了更新。',lookup:evidencePack(b,h)})]
   }
   if((a.impact||a.pilot)&&(!continuation||a.result?.id!==previously?.outcome||a.pilot?.id!==previously?.order)&&!['pilot','done','assigned'].includes(initial.at(-1)!.object))initial=[...initial,recap(b,h)]
   if(route.focus==='minute'&&!continuation)initial=previous.length?previous:[sourceReply(b,h)]
   else if(!continuation&&previous.length)initial=[...previous,...initial]
   if(sendOpening)initial=previous.length?previous:[first]
   return {initial,direct:direct||!!a.impact||!!a.pilot,previously,supplied,first,sendOpening,previous}
 })
 const [items,setItems]=useState(start.initial)
 const [select,inspect]=useState('')
 const [draft,type]=useState('')
 const [note,put]=useState(start.previously?.note??'')
 const [source,setSource]=useState(start.previously?.source||'经办人补充纪要')
 const [annual,byYear]=useState(start.previously?.annual??false)
 const [reading,stage]=useState<'plan'|'tool'|'write'|''>('')
 const [consult,look]=useState(false)
 const [edit,taking]=useState(false)
 const [heard,history]=useState<Dialogue[]>([])
 const [live,setLive]=useState(false)
 const [manual,operator]=useState(false)
 const [pressPlan,setPlan]=useState<PressPlan>()
 const [acknowledgement,setAck]=useState<ReviewState>()
 const machine=useRef<OnDesk>({update:setPlan})
 const receiptBook=useRef<ReceiptBridge>({update:setAck})
 const [compareLine,previewLine]=useState(false)
 const [adjusting,changeTerms]=useState(false)
 const [pressView,printInPlace]=useState(false)
 const agendaUser=useRef('')
 const receiptsUser=useRef('')
 const delivered=useRef(new Set<string>())
 const [transferAsked,seekOperator]=useState(false)
 const segment=useRef(0)
 const reschedule=useRef(false)
 const [motion,setMotion]=useState('held')
 const [frozen,freeze]=useState(false)
 const [amend,amending]=useState(false)
 const defaultTopic='扣除客户指定的供应商，未来一年能交给本地做的有多少'+unit+'？'
 const [topic,changeTopic]=useState(start.previously?.topic||defaultTopic)
 const [editingTopic,openTopic]=useState(false)
 const [stopped,stay]=useState(start.previously?.paused??false)
 const moving=activeMotion()
 function activeMotion(){return motion!=='held'&&items.at(-1)?.object==='finding'&&!select&&!consult}
 function pauseContact(user='暂不联系'){
    abort();stay(true)
    add(uniqueLine({user,object:'hold',amount:0,ref:h.gate.id,summary:'暂不联系客户，保留待核条件',
      line:'好，先不联系。只按已核订单算，覆盖率是 '+pct(100*p.base/p.cap,p.rate)+'。',
      detail:'明天可以保留一次摸底沟通，先不承诺落地。等'+p.buyer+'确认年度可转量达到 '+num(p.required,3)+' '+unit+'，再谈新线。'}))
 }
 const fileInput=useRef<HTMLInputElement>(null)
 const [overFile,showDrop]=useState(false)
 const input=useRef<HTMLTextAreaElement>(null)
 const stream=useRef<AbortController|undefined>(undefined)
 const field=useRef<HTMLDivElement>(null)
 const latest=items.at(-1)!
 const visible=items.find(s=>s.id===select)??latest
 const active=visible===latest
 const lastVerdict=items.findLast(x=>x.object==='verdict')
 const considering=latest.object==='goal'&&latest.agenda&&!latest.agenda.applied
 const proposing=latest.object==='press'&&!a.pilot&&!a.impact
 const doingPress=active&&!consult&&(proposing||!!a.pilot&&latest.object==='pilot'&&pressView)
 const doingReview=active&&!consult&&latest.object==='returns'&&!!a.pilot
 const alternative=visible.object==='alternative'
 const inPark=alternative&&!compareLine
 const readyToChoose=active&&latest.object==='alternative'&&!a.pilot&&!a.impact
 const boardIdentity=doingPress?'press':doingReview?'returns':inPark?'alternative':alternative?'verdict':visible.object
 const noteMode=latest.object==='note'||latest.object==='ready'
 const proof=latest.object==='review'?latest.voice:undefined
 const readingNote=useMemo(()=>minute(b,p,note,annual),[b,note,annual])
 const version=useRef(h.latest.id)
 const trial=useRef(a.pilot?.id)
 const returned=useRef(a.result?.id)
 const owner=useRef(issue)
 const mounted=useRef(false)
 const showRecord=()=>show({type:'history',inquiry:q.id})
 const focus=()=>{requestAnimationFrame(()=>input.current?.focus({preventScroll:true}))}
 const scrollToNow=()=>{inspect('');look(false)}
 const add=(next:Sheet)=>{
   setItems(rows=>[...rows,next]);previewLine(false);scrollToNow()
 }
 const patch=(id:string,body:Partial<Sheet>)=>setItems(rows=>rows.map(t=>t.id===id?{...t,...body}:t))
 const awaiting=useRef('')
 const abort=()=>{
   stream.current?.abort();stream.current=undefined
   const key=awaiting.current;awaiting.current=''
   if(key)setItems(rows=>rows.map(s=>s.id!==key?s:{...s,stopped:!s.line,job:s.job?.state==='working'?{...s.job,state:'stopped'}:s.job}))
   stage('')
 }
 const bridge=useRef<CallBridge>({receive(){},heard(){}})
 const answering=useRef(false)
 const currentCall=useRef('')
 const humanConfirmation=useRef('')
 const closeCall=(quiet=false)=>{
    setLive(false);operator(false);seekOperator(false)
    if(currentCall.current){patch(currentCall.current,{job:{kind:'call',name:'模拟回访',detail:'通话停止，未入库',state:'done'}});currentCall.current=''}
    if(!quiet)add(uniqueLine({object:'quote',line:'已停下，通话内容没有入库。',ref:h.gate.id,summary:'回访已停止'}))
    focus()
 }
 function liveMessage(user:string,summary:string,lines:Dialogue[],taking:boolean){
    if(currentCall.current){
      const prior=lines.slice(segment.current)
      patch(currentCall.current,{transcript:prior,job:{kind:'call',name:'模拟回访 · '+p.buyer,detail:prior.length?prior.length+' 句通话记录':'通话继续',state:'done'}})
    }
    segment.current=lines.length
    const event=uniqueLine({user,object:'call',intro:summary,line:'',cite:p.row.org.person.split(' · ')[0],job:{kind:'call',name:'模拟回访 · '+p.buyer,detail:taking?'专员接听':'信息助手追问',state:'working'}})
    currentCall.current=event.id
    add(event)
    focus()
 }
 bridge.current.join=seekOperator
 bridge.current.transfer=(taking,lines)=>{
    operator(taking)
    const {notes}=interviewLedger(lines,p.a.s)
    const open=notes.find(n=>n.metric==='open')
    const lead=notes.find(n=>n.metric==='lead')
    const condition=open?'已听到 '+displayValue(open,p.a.s)+' 可转。':'年度可转量还没核清。'
    const needed=!open?'我接着核对年度可转量。':!lead?'我接着问还缺的'+a.s.process+'交期。':'我来整理原话。'
    history(lines)
    liveMessage(taking?'我来接听。':'交还梦泽。',taking?condition+'现在由你和'+(p.row.org.person.split(' · ')[0]||p.buyer)+'对话。':needed,lines,taking)
 }
 bridge.current.heard=(lines)=>{
    history(lines)
    if(!currentCall.current)return
    const last=lines.at(-1)
    const found=interviewLedger(lines,a.s).notes
    const open=found.find(n=>n.metric==='open')
    const status=last?.speaker==='officer'?('问'+(open?a.s.process+'交期':'年度可转量')):open?'已听到 '+displayValue(open,a.s)+' 可转':'已收到答复'
    patch(currentCall.current,{transcript:lines.slice(segment.current),job:{name:'模拟回访 · '+p.buyer,detail:status,kind:'call',state:'working'}})
 }
 bridge.current.receive=(data:CallData)=>{
   if(answering.current)return
   answering.current=true
   const {notes,clarify}=interviewLedger(data.lines,a.s)
   const open=notes.find(t=>t.metric==='open')
   const locked=notes.find(t=>t.metric==='bound')
   const lead=notes.find(t=>t.metric==='lead')
   const goal=notes.find(t=>t.metric==='goal')
   const line=open?(p.row.org.person.split(' · ')[0]||p.buyer)+'说，未来一年能转 '+displayValue(open,a.s)+'。'+(locked?'另有 '+displayValue(locked,a.s)+' 由客户指定。':''):'我拿到了新的原话。'+(clarify?'这只是'+clarify.period+'数，不能按年计。':'')
   const detail=lead&&goal?'还问到了'+a.s.process+'要 '+displayValue(lead,a.s)+'，希望 '+displayValue(goal,a.s)+'。':''
   if(currentCall.current)patch(currentCall.current,{voice:data,transcript:data.lines.slice(segment.current),job:{kind:'call',name:'模拟回访 · '+p.buyer,detail:data.lines.filter(l=>l.speaker==='company').length+' 次答复，已提取 '+notes.length+' 项待核信息',state:'done'}})
   currentCall.current=''
   setLive(false);operator(false);seekOperator(false)
   if(reschedule.current){
     reschedule.current=false
     const draft=taskDraft(b,a,'verify',q)
     show({type:'newTask',fields:{...draft,org:p.row.org.id,title:'与'+p.buyer+'另约交付沟通',note:'确认双方可用时间，核对交期和样袋验收条件。'}})
   }
   add(uniqueLine({object:'review',voice:data,line,detail,summary:'回访原话，'+(open?'可转 '+displayValue(open,a.s):'待补口径'),quoted:open?.quote}))
   focus()
 }
 const request=async(text:string,first?:Sheet)=>{
   abort()
   const controller=new AbortController()
   stream.current=controller
   const {signal}=controller
   const row=first??uniqueLine({user:text,object:visible.object==='map'?'map':receipt?'verdict':'quote',line:'',ref:receipt?.id??h.gate.id,location:visible.location,resource:visible.resource,
      job:{name:'查阅当前委托',detail:'查找与这句话有关的资料',kind:'source',state:'working'}})
   awaiting.current=row.id
   if(!first)add(row)
   const gathered:SourceTool[]=[]
   const matchingTool=(items:SourceTool[])=>({kind:'source' as const,name:items[0]?.name||'地方档案检索',detail:items.length?unique(items.flatMap(t=>t.refs)).length+' 项依据　·　'+items.map(t=>t.name).slice(1,3).join('、').replace(/^$/,'已返回'):'未找到可引用的记录',state:'done' as const})
   const data=finding(b,h)
   let hasTools=false
   const local=()=>{
     const results=first?evidencePack(b,h):localResearch(b,h,text)
     if(first)patch(row.id,{...data,lookup:results})
     else patch(row.id,{line:results[0]?.text.split('\n')[0]||'还需要补充项目和统计范围。',lookup:results,summary:text,model:'local',job:matchingTool(results)})
   }
   stage('plan')
   try{
     await research(b,h,text,signal,r=>{
       if(signal.aborted)return
       if(r.phase==='plan')stage('plan')
       if(r.phase==='tool'&&r.tool){
         gathered.push(r.tool);stage('tool')
         const paired=first&&r.tool.name==='算订单覆盖率'
         if(paired)hasTools=true
         patch(row.id,{...(paired?data:{}),...(!first?{job:matchingTool(gathered)}:{}),lookup:[...gathered]})
       }
       if(r.phase==='write')stage('write')
       if(r.phase==='error'||r.phase==='unknown'){
          if(first)local()
          else patch(row.id,{line:r.text??'暂时没有查到这条记录。',summary:text,job:matchingTool(gathered)})
       }
       if(r.phase==='done'&&r.boot){
         const result=r.boot.book.inquiries.find(x=>x.id===r.inquiry)?.turns.find(t=>t.id===r.turn)
         update(r.boot)
         if(!result){local();return}
         const anchor=result.refs.find(id=>b.facts.some(f=>f.id===id&&f.org===p.row.org.id))
         const reply=result.answer.split(/\n+/).filter(Boolean)
         const full=result.answer
         const lead=reply[0]
         patch(row.id,{...(first?hasTools?{}:data:{line:full,summary:lead?.slice(0,58),ref:anchor??row.ref,job:matchingTool(result.tools)}),
           answer:full,model:result.model,refTurn:result.id,lookup:result.tools,proof:unique([...(first?data.proof??[]:[]),...result.refs])})
       }
     })
   }catch{if(!signal.aborted)local()}
   finally{if(!signal.aborted){stage('');stream.current=undefined;awaiting.current=''}}
 }
 function beginCall(words='请回访'+p.buyer){
    if(!b.demo)return show({type:'write',org:p.row.org.id,metric:'open'})
    materialSound.ready()
    abort()
    stay(false);history([]);answering.current=false;segment.current=0;operator(false);seekOperator(false);reschedule.current=false
    const also=a.slow.length?'，再问'+a.s.process+'交期':''
    const queued=uniqueLine({object:'call',user:words,line:'',intro:'我先核对扣除指定采购后，未来一年能转多少'+also+'。',job:{kind:'call',name:'模拟回访 · '+p.buyer,detail:'联系'+(p.row.org.person.split(' · ')[0]||p.buyer),state:'working'},cite:p.row.org.person.split(' · ')[0],summary:'委托信息助手回访'+p.buyer})
    currentCall.current=queued.id
    add(queued)
    setLive(true)
 }
 const correctNote=(raw:string,user:string,scope=false)=>{
   const body=raw.trim().slice(0,2200)
   const v=minute(b,p,body,scope)
   if(v.kind==='test'&&v.preview){measure(v.preview.amount,user);return}
   put(body);byYear(scope);stay(false)
   const old=v.other?.period
   const prompt=v.kind==='empty'?'好，先不打。我来核对纪要。周经理当时怎么说？':v.kind==='scope'?(old==='月度'?'这 '+num(v.other?.volume,3)+' '+unit+' 是单月数，不能乘十二。':'这笔数量和年产能的口径不同。'):v.kind==='ready'?'这份纪要已经说清了。未来一年可转 '+num(v.value,3)+' '+unit+(v.restricted!=null?'，另有 '+num(v.restricted,3)+' '+unit+' 客户指定':'')+'，不用再打电话。':v.title+'。'
   const more=v.kind==='scope'?'扣掉客户指定的部分，未来一年能转回本地多少？':v.kind==='empty'||v.kind==='ready'?'':v.next
   add(uniqueLine({user,object:v.kind==='ready'?'ready':'note',job:body?{kind:'file',name:'核对纪要与原档案',detail:v.kind==='scope'?'单月数量，保留原话':v.kind==='ready'?num(v.value,3)+' '+unit+' 可转 · 年度口径':v.title}:undefined,line:prompt,detail:more,summary:prompt,quoted:body,amount:v.value,ref:h.gate.id}))
   focus()
 }
 async function attach(file:File){
   if(!file||busy)return
   if(live){toast('先结束通话，再核对纪要。');return}
   try{
     const document=await readAttachment(file)
     abort();setSource(document.name);taking(false);type('')
     correctNote(document.text,'已附上 '+document.name)
   }catch(error){
     toast(error instanceof Error&&/[\u3400-\u9FFF]/.test(error.message)?error.message:'没有读到文件正文。请检查格式或粘贴原话。',true)
   }
 }
 function measure(n:number,words?:string,drag=false){
   if(n<0||n>p.gross||!Number.isFinite(n)){
    add(uniqueLine({user:words,object:'quote',line:'这笔数超出了档案的 '+num(p.gross,3)+' '+unit+' 外协总量。请先核对范围。',ref:h.gate.id}))
    return
   }
   const {covered:m,shift}=designatedOrders(p,n)
   const answer=m.diff<0?'还差 '+num(-m.diff,3)+' '+unit+'。':m.diff===0?'刚好达到约谈线。':'够谈，比约谈线多 '+num(m.diff,3)+' '+unit+'。'
   const sentence='按 '+num(n,3)+' '+unit+' 试算，覆盖率 '+pct(m.rate,p.rate)+'，'+answer
   const explanation=shift?'其中 '+num(shift,3)+' '+unit+' 要先取得客户书面许可。原记录和安排都没动。':'我没改档案和约谈安排。'
   const object={object:'trial' as const,job:{kind:'calc' as const,name:'订单条件试算',detail:num(p.base,3)+' ＋ '+num(n,3)+' ＝ '+num(m.total,3)+' '+unit+' · '+pct(m.rate,p.rate)},line:sentence,detail:explanation,summary:sentence,amount:n,ref:h.receipt?.id??h.gate.id}
   if(drag&&latest.object==='trial'){patch(latest.id,object);return}
   add(uniqueLine({...object,user:words||'按 '+num(n)+' '+unit+' 试算'}))
 }
 function baseline(words?:string){
   add(uniqueLine({user:words,...(receipt?decision(h):finding(b,h)),lookup:evidencePack(b,h)}))
 }
 function why(user:string){
   const t=runTools(b,{...q.plan,tools:['算订单覆盖率','查证据缺口']},user)
   const line=p.lead+'的门槛是 '+pct(p.rate)+'，也就是 '+num(p.threshold)+' '+unit+'。扣掉另 '+p.rest.length+' 家的 '+num(p.base)+' '+unit+'，'+p.buyer+'至少得有 '+num(p.required,3)+' '+unit+'。'
   add(uniqueLine({user,object:'threshold',amount:p.required,line,job:{kind:'calc',name:'反推约谈门槛',detail:num(p.threshold,3)+' − '+num(p.base,3)+' ＝ '+num(p.required,3)+' '+unit},summary:'核算约谈门槛 · '+num(p.required,3)+' '+unit,proof:[...a.capacity.refs,...a.gate.refs,...p.rest.flatMap(r=>r.refs)],lookup:t}))
 }
 const contextMaps=useRef(new Map<string,{shown:boolean,reply?:Partial<Sheet>}>())
 const completeMap=(id:string,reply?:Partial<Sheet>)=>{
    const record=contextMaps.current.get(id)
    if(!record)return
    if(reply)record.reply=reply
    else record.shown=true
    if(record.shown&&record.reply){
       patch(id,record.reply)
       contextMaps.current.delete(id)
    }
 }
 useLayoutEffect(()=>{
   for(const [id]of contextMaps.current)if(id!==visible.id||consult)completeMap(id)
 },[visible.id,consult])
 async function findPlace(words:string){
   const g=geography(b,h,words,latest.location??h.file?.link.id)
   if(!g)return void request(words)
   const family=g.kind==='tech'?'技术流':g.kind==='capital'?'资本流':'人口流'
   const cities=[g.from,g.peer?.from.replace(/市$/,'')].filter(Boolean).join('、')
   const entry=g.kind==='tech'?(latest.object==='map'?'我换到技术流，查':'我先查')+cities+'和孝感的联合专利。':g.kind==='capital'?'我查一下'+cities+'流入孝感的已披露投资。':'我先查'+cities+'与孝感的人口往来。'
   const record=uniqueLine({user:words,object:'map',intro:entry,job:{kind:'flow',name:'流空间分析',detail:family+' · 流入孝感',state:'working'},location:g.record?.id??g.main.id,resource:g.kind,line:'',summary:'查城际联系 · '+g.from+(g.kind==='tech'?'技术合作':g.kind==='capital'?'投资去向':'')})
   add(record)
   if(g.record)contextMaps.current.set(record.id,{shown:false})
   if(!g.record){patch(record.id,{job:{kind:'flow',name:'流空间分析',detail:family+' · '+g.from+'未收录'},line:g.reason,detail:'保留原来的城市线索。缺少记录，暂时不能比较强弱。'});return}
   const next=h.file?.link.id===g.record.id?b:await save({type:'direction',sid:q.sid,inquiry:q.id,link:g.record.id})
   if(!next){contextMaps.current.delete(record.id);patch(record.id,{job:{kind:'flow',name:'流空间分析',detail:family+' · 未能保存',state:'failed'},line:g.reason,detail:'城市联系还没有写入项目。'});return}
   const tools=runTools(next,{...q.plan,contextInquiry:q.id,tools:['查流空间联系','找对接对象']},words)
   completeMap(record.id,{lookup:tools,job:{kind:'flow',name:'流空间分析',detail:family+' · '+g.from+'至孝感　'+num(g.record.value,2)+(g.kind==='capital'?' 万元':g.kind==='tech'?' 联系强度':' 迁徙指数'),state:'done'},line:g.reason+g.notFound,detail:g.kind==='tech'?'我把技术合作线索记在'+g.target.name+'名下。先找'+g.contact+'谈联合打样。':g.kind==='capital'?'已把投资联系记入本次委托。找'+g.target.name+g.contact+'核实出资主体和行业是否相关。':'已把'+g.from+'的'+g.target.name+' · '+g.contact+'带回本次委托。城市联系不能证明本地订单。'})
 }
 function trialProposal(user?:string){
   const compute=runTools(b,{...q.plan,tools:['看产业联系','比较补链路径']},'打样慢是否为多家企业的共同问题')
   const staff=a.slow.map(w=>w.org.name).join('、')
   const n=a.slow.length
   const heading='我又对照了'+staff+'的走访记录。'+n+' 家都在等'+a.s.process+'，平均 '+num(a.waitAvg)+' 天，期望 '+num(a.targetAvg)+' 天。'
   add(uniqueLine({user,object:'alternative',act:'strategy',version:h.latest.id,
    line:heading,detail:(a.provider?.name??'本地服务方')+'还有 '+num(a.slots.n)+' 小时可排。借用现有设备试 '+n+' 批，只需 '+num(a.trialHours)+' 小时。',
    job:{kind:'map',name:'园区供需匹配',detail:n+' 家买家 · '+(a.provider?.name??'本地服务方')+' · '+num(a.slots.n)+' 小时'},lookup:compute,
    proof:unique([...a.slow.flatMap(w=>w.refs),...a.slots.refs,...a.batchHours.refs])}))
 }
 function settled(id:string){
   if(id!==latest.id||latest.object!=='verdict'){completeMap(id);return}
   if(!latest.relay||delivered.current.has(id)||!active||a.pilot||a.impact||!h.directTrial)return
   delivered.current.add(id)
   patch(id,{relay:false})
   trialProposal()
 }
 async function setGoal(words?:string){
   const choice=latest.agenda
   if(!choice||choice.applied||busy)return
   const next=await save({type:'target',goal:choice.next})
   if(!next)return
   materialSound.cue('latch')
   add(agendaPreview(next,choice.next,words||'采用“'+goals[choice.next].label+'”。',choice))
 }
 function rejectGoal(words='保持原目标。'){
   const keep=agendaPreview(b,focusGoal(b),words)
   add({...keep,line:'保留“'+goals[focusGoal(b)].label+'”，原来的安排没动。'})
 }
 function pilot(text='先试一次共享打样。'){
    if(a.pilot||a.impact||busy)return
    if(a.s.name!=='食品包装'||!a.slow.length||a.slow.length>4||!a.batchHours.n||!a.slots.n)return show({type:'newTask',fields:{...taskDraft(b,a,'pilot',q),adopt:true}})
    const fields=taskDraft(b,a,'pilot',q)
    printInPlace(true);changeTerms(false);setPlan(undefined)
    const proposal=uniqueLine({user:text,object:'press',act:'strategy',
      job:{kind:'task',name:'拟定试单与机时安排',detail:(a.provider?.name??'本地服务方')+' · '+a.slow.length+' 家各打一版'},
      line:'我按每批 '+num(a.batchHours.n)+' 小时排了样袋。由'+fields.owner+'跟进，计划 '+mmdd(fields.due)+' 复盘。',detail:'逐批看交期和质量，不能只看平均数。',proof:fields.refs})
    add(proposal)
 }
 receiptBook.current.select=(ok,spoken)=>{
   if(!a.pilot)return
   const rows=sampleRecords(b,a.pilot,ok)
   const days=rows.reduce((r,s)=>r+s.days,0)/Math.max(rows.length,1)
   const passed=rows.filter(s=>s.passed&&s.days<=(a.pilot!.target??7)).length
   add(uniqueLine({user:spoken||(ok?'看按期交付的回单。':'看仍有延误的回单。'),object:'returns',act:'strategy',
     job:{kind:'calc',name:'预核交样时间与验收',detail:passed+' / '+rows.length+' 批按期通过 · 模拟回单'},
     line:'平均交样 '+num(days,2)+' 天，'+(passed===rows.length?'都赶上了。':'还有 '+(rows.length-passed)+' 批超期或没通过验收。')+'先核对，暂不改变任务顺序。'}))
 }
 function checkReceipt(user='核对试单回单。'){
   if(!a.pilot)return
   if(!a.pilot.participants?.length||a.s.name!=='食品包装')return show({type:'task',id:a.pilot.id,report:true})
   setAck(undefined)
   add(uniqueLine({user,object:'returns',act:'strategy',line:'我把每批样袋和原来的交期对在一起。按期交样、验收也通过，才算做到了。',
    job:{name:'核对样袋回单',detail:a.pilot.participants.length+' 批 · 目标 '+num(a.pilot.target)+' 天内'+(b.demo?' · 模拟回单':''),kind:'file'},
    proof:a.pilot.refs}))
 }
 async function scheduleNext(text='就按这个顺序，把下一项交给招商决策。'){
    const next=council(b).rows[0]
    if(!next||next.sid===q.sid||busy)return
    const snap=await save({type:'issue',sid:next.sid})
    if(!snap)return
    const task=snap.assignments!.at(-1)!
    const resource=next.a.blocked[0]
    const item=resource?.m==='power'?'核查可供电力和接电日期':task.check
    add(uniqueLine({object:'assigned',user:text,cite:next.sid,act:'decision',line:'已接下'+next.a.s.name+'的委托。'+next.a.support+'。',detail:task.check,ref:task.inquiry,proof:task.refs,
       job:{kind:'task',name:'接续产业任务',detail:item},lookup:runTools(snap,{sid:next.sid,intent:'fit',tools:['核对园区余量','查证据缺口']},task.title)}))
 }
 function lineInstead(){
   const base=taskDraft(b,a,'verify',q)
   show({type:'newTask',fields:{...base,title:'核对'+p.buyer+'可转订单清单',org:p.row.org.id,refs:p.row.refs,note:'向'+p.buyer+'核验排产表及指定采购的书面限制。现有材料仍差 '+num(a.deficit)+' '+unit+'，先不恢复约谈。'}})
 }
 function arrange(){show({type:'newTask',fields:{...taskDraft(b,a,'meet',q),title:'重新约见'+p.lead,adopt:true}})}
 async function commit(words:string){
   if(busy)return
   abort()
   const drafts=proof?interviewLedger(proof.lines,a.s).notes.map(x=>makeDraft(b,p.row.org.id,x.metric,x,true)):
      minuteDrafts(b,p,readingNote,source)
   if(!drafts.length)return
   if(proof){
    const open=drafts.find(t=>t.metric==='open')?.value
    const locked=drafts.find(t=>t.metric==='bound')?.value
    if(!Number.isFinite(open)||Number(open)+Number(locked??p.row.bound.n??0)>p.gross+1e-6||drafts.some(d=>d.resolution==='alongside'&&typeof d.value==='number')){
      show({type:'review',call:proof});return
    }
   }
   const oldId=h.latest.id
   humanConfirmation.current=words
   const next=await save({type:'record',items:drafts,call:proof,reason:proof?'经办人核对回访原话':'经办人核对'+source+'，补充年度可转量'})
   if(!next)return
   materialSound.cue('confirm')
   put('');taking(false);byYear(false)
   const current=next.inquiries.find(x=>x.id===q.id)?.versions.at(-1)
   if(current?.id===oldId)add(uniqueLine({user:words,object:'quote',line:'已按原话归档。订单和安排没有变化。',ref:drafts[0].org===p.row.org.id?next.facts.at(-1)?.id:h.gate.id}))
 }


 const attention=()=>{
   if(proof)return show({type:'review',call:proof})
   type(note);taking(true);focus()
 }
 const returnHere=()=>{look(false);inspect('');focus();scrollToNow()}
 function send(raw:string){
  const text=raw.trim()
  if((!text&&!edit)||busy)return
  if(/(?:sk-[\w.-]{12,}|api\s*[-_]?key\s*[=:：]|AccessKeySecret|-----BEGIN .*PRIVATE KEY)/i.test(text)){toast('请移除访问凭据，只提交与本次委托有关的材料。',true);return}
  type('');abort();returnHere()
  if(edit){taking(false);correctNote(text,'更正纪要，'+text);return}
  const compact=text.replace(/\s/g,'')
  if(!live&&/^(?:稍等|等一下|等会儿|暂停|先停一下|先停|等等|停一下)[！。]?$/.test(compact)&&moving){freeze(true);return}
  if(!live&&frozen&&/接着|继续|交还|你来/.test(text)){freeze(false);return}
  if(!live&&/暂不联系|暂时别联系|先别联系|先不联系|不要联系|不回访|不用回访|先不回访|暂不回访|先别打|先不打|不用打|不要打|别打了/.test(text)&&!/(纪要|材料|记录|吨|试算|月报|新消息|文件|新情况|有答案|有答复|信息|假设|如果)/.test(text)&&h.waiting){pauseContact(text);return}
  if(!live&&/^(?:改成问|请改问|改问|问题改成|改成这样问|回访时问|先问他)[，,。：“: ]*/.test(text)){
     const revised=text.replace(/^(?:改成问|请改问|改问|问题改成|改成这样问|回访时问|先问他)[，,。：“: ]*/,'').replace(/[”"]$/,'').trim()
     if(revised){changeTopic(revised);add(uniqueLine({user:text,object:'quote',ref:h.gate.id,line:'已换成你的问法。等你确认后再联系。'}));stay(false);return}
  }
  freeze(false)
  const memo=hasPaper.test(text)||reportsQuantity(text,p)
  if(live){
    if(/我来接听|我来接|我接手|转给我|我自己问|我跟他谈|我跟她谈|我来讲|我来问/.test(text)){bridge.current.take?.(true);return}
    if(/交还梦泽|还给梦泽|交给梦泽|你接着问|你接着来|你来接|你继续问|让梦泽继续|继续由你/.test(text)){bridge.current.take?.(false);return}
    if(memo&&!manual&&!/问问|帮我问/.test(text)){
      bridge.current.stop?.();closeCall(true)
      correctNote(/吨|件|天/.test(text)?noteText(text):'',text);return
    }
    if(/挂断|结束回访|核对原话/.test(text)){bridge.current.finish?.();return}
    if(manual){bridge.current.ask?.(text);return}
    const directive=text.replace(/^(?:梦泽[，,]?|麻烦你|帮我|你|请|再|顺便|替我|一下|接着|追问|问问|问一下|问下|问他|问她|问|周经理[，,]?|说|[，,:： ])+/,'').replace(/[。?!？]+$/,'')
    const intended=/打样|交期|要等几天|交样/.test(directive)?'现在小批量打样一般要等几天？您希望几天内拿到样袋？':/试单|愿意参加/.test(directive)?'如果我们先安排一轮试单，您愿意参加吗？':(directive?directive+'？':text)
    liveMessage(text,'我把这个问题带给'+whom+'。',heard,false)
    bridge.current.ask?.(intended);return
  }
  if(/^(?:好的?|行|可以|就|请|嗯|那)?(?:放弃|取消|撤销|返回|收起|不采纳|不入库|先不存|算了|先不录|丢弃|回到|还原)(?:刚才的?|这次|原来的?)?(?:原始|原)?(?:纪要|回访|试算|记录|研判|假设|这份|档案|入库|测算|安排|材料)?[！。!]*$/.test(compact)){
    put('');baseline(text);return
  }
  if(considering&&!/[？?]/.test(text)){
    if(/保持|保留|先不|不要改|不换|先别|不改|原目标|取消|算了/.test(text)){rejectGoal(text);return}
    if(accepted.test(text)||/采用|确认|确定|就这么|按这个来|同意|执行/.test(text)){void setGoal(text);return}
  }
  const wanted=requestedGoal(text)
  if(wanted){add(agendaPreview(b,wanted,text));return}
  if(latest.object==='goal'&&latest.agenda?.applied&&/交给招商|交办|交过去|下达|接着办/.test(text)&&!/[？?]/.test(text)){
    if(latest.ref===q.sid)baseline(text)
    else void scheduleNext(text)
    return
  }
  if(proposing){
    if(/^(确认|同意|可以|就按这个|好的|采纳|按此|发起|确定|好)[。！! ]*$|确认采纳|采纳并|同意发起/.test(text)&&!/[?？]|不|别/.test(text)){
      if(pressPlan?.valid){agendaUser.current=text;void machine.current.approve?.()}return
    }
    const count=compact.match(/(?:只|先|改成|改为|首轮)(?:打|做|试|选|留|安排|要)?([一二两三四1234])(?:家|批|版)/)
    const target=compact.match(/(?:目标|交期|期限|改为|改成|调整到|控制在).{0,3}?([一二两三四五六七八九十0-9]+)天/)
    const person=compact.match(/(?:交给|经办人改成|改由)([\u4e00-\u9fff]{2,6}?)(?:跟进|负责|办理|经办|[。！]|$)/)
    if(count||target||person){
      const changes={count:count?asNumber(count[1]):undefined,target:target?asNumber(target[1]):undefined,owner:person?.[1]}
      if(changes.count&&changes.count>a.slow.length||changes.target!=null&&(!changes.target||changes.target>365)){
        toast('请核对可用的试单对象和目标天数。',true);return
      }
      machine.current.change?.(changes)
      const n=changes.count??pressPlan?.count??a.slow.length
      add(uniqueLine({user:text,object:'press',act:'strategy',line:'已调整草案。'+n+' 批共需 '+num(n*a.batchHours.n!)+' 小时，交样目标 '+num(changes.target??pressPlan?.target)+' 天。',job:{kind:'calc',name:'重排机时',detail:'草案未提交'}}))
      return
    }
  }
  if(doingReview){
     if(/仍有延误|没赶上|延期|超期/.test(text)){receiptBook.current.choose?.(false,text);return}
     if(/按期交付|按时交付|都通过了/.test(text)){receiptBook.current.choose?.(true,text);return}
     if(/确认回单|完成复盘|确认复盘|没问题|^确认[。！]*$/.test(text)&&!/[?？]/.test(text)&&acknowledgement?.valid){receiptsUser.current=text;void receiptBook.current.commit?.();return}
  }
  if(a.impact&&/交办|交给招商|接着核|先办冷链/.test(text)&&!/[?？]/.test(text)){void scheduleNext(text);return}
  if((proof||latest.object==='ready')&&(processRecord.test(text)||accepted.test(text))&&!stopWord.test(text)&&!/[?？]|怎么|为什么|能不能|要不要/.test(text)){
    void commit(text);return
  }
  if(proof&&/更正|修改|校订|不对|改为|纠正/.test(text)){attention();return}
  if(/(?:暂缓|暂停|取消|推迟|先不|恢复|重新)(?:这次|明天|原来)?(?:的)?(?:约谈|去谈|去见|会面|见面|安排|跟进)/.test(compact)&&!/[?？]|要不要|是否/.test(text)){
    if(h.canRebook&&/恢复|重新/.test(text)){arrange();return}
    if(p.active){invoke(desk,p,{kind:p.active.status==='paused'?'resume':'pause'});return}
  }
  if((cityRequest.test(text)||requestedResource(text)&&(/技术流|人口流|资本流|更看重|侧重|优先考虑|先查|换成|切换|更想找|我想看|看看|侧重|改看/.test(text)||latest.object==='map')||latest.object==='map'&&/武汉|鄂州|换个城市/.test(text))&&!/订单.{0,6}证明|证明.{0,6}订单|能说明|算成|真假|从哪来|为什么/.test(text)){void findPlace(text);return}
  const r=direct(b,p,text)
  if(whyPriority.test(text)||r?.kind==='origin'){add(priorityReply(b,h,text));return}
  if(inspectSource.test(text)&&(!memo||/更新.{0,12}(?:资料|档案)/.test(text)&&!reportsQuantity(text,p))&&!/打电话|回访/.test(text)){add(sourceReply(b,h,text));return}
  if(/(?:核对|跟进|录入|看|查看|复盘).{0,6}(?:回单|回执|试单|交样)/.test(text)&&a.pilot){checkReceipt(text);return}
  if(/共同问题|另外两家|还有谁|谁也|还有哪|共性|打样|试单|试一轮|共享设备|交期|看园区|园区.{0,8}(?:三家|关系|协作|企业|全景)|汇彩|看看禾川|看看泽丰|看看汀兰/.test(text)&&!memo&&!/天|回访/.test(text)&&!noteMode&&a.slow.length){
    if((/采纳|发起|安排|开始|拟一|做一次|拟定|同意|先试|选共享|先做|先解决/.test(text)||/^(试一轮|试单吧|先试试)[。！]?$/.test(text))&&h.directTrial&&!a.pilot&&!a.impact&&!/[?？]/.test(text)){pilot(text);return}
    if(a.impact||a.pilot){add({...recap(b,h),user:text});return}
    const requested=/看|放大|查一下|聚焦|对焦/.test(text)?[a.provider,...a.slow.map(w=>w.org)].find(o=>o&&text.includes(o.name.slice(0,2)))?.id:undefined
    add(uniqueLine({user:text,object:'park',cite:requested,job:{kind:'map',name:'园区供需匹配',detail:a.slow.length+' 家企业 · '+(a.provider?.name??'待查服务方')+' · '+num(a.slots.n)+' 小时'},line:a.slow.length+' 家企业都在等'+a.s.process+'，平均 '+num(a.waitAvg)+' 天，目标是 '+num(a.targetAvg)+' 天。',
      detail:a.readiness?'我核过'+a.provider?.name+'的机时。首轮只需 '+num(a.trialHours)+' 小时，现有 '+num(a.slots.n)+' 小时能接住。':'我先查本地服务能力，能否试做一批。',
      proof:a.slow.flatMap(w=>w.refs),summary:'共性瓶颈 · '+a.s.process,lookup:runTools(b,{...q.plan,tools:['看产业联系','比较补链路径']},text)}));return
  }
  const lifted=releaseTrial(b,p,text)
  if(lifted!=null){measure(lifted,text);return}
  if(r?.kind==='why'||/为什么是|怎么算|门槛|一千八.*来|至少得有多少|底线/.test(text)&&!memo&&!readsAsHypothesis(text)){why(text);return}
  if(r?.kind==='test'&&(readsAsHypothesis(text)||(!memo&&!noteMode&&!/更正|实际|核实|回复|书面|经理说|已经确认/.test(text)))){measure(r.value,text);return}
  if(/^(好|好的|可以|那就|请|现在|麻烦你|你|授权|同意|让梦泽|交给|让)?[，, ]?(你|帮我|让|请|信息助手|产业信息助手|去|先|来|再|给我|用|直接|梦泽|模拟|再去|代我|让助手|让它|你去|帮忙|来个){0,7}(问问|去问|核实一下|核实吧|打吧|问吧|回访|联系|打给|打电话|打个电话|打这通|打过去|打一通|打个|打一下|问一下|问清|调查|打通)/.test(compact)||r?.kind==='call'||accepted.test(text)&&h.waiting&&!noteMode&&!proof){
    if(!stopWord.test(text)&&!/[?？]|是否|能否|回答了|说过|说了|当时|哪一句|为什么/.test(text)){
      beginCall(text);return
    }
  }
  if(noteMode&&/^(对|是的?|确认|嗯|是|就)?(的|指的|按|为|是)?(未来|接下来|明年|往后)?(一年|全年|12个月|十二个月|年度|年可转量)(的|的量|口径|的数据)?[！。]*$/.test(compact)&&readingNote.value!=null){
    correctNote(note,text,true);return
  }
  if(memo||r?.kind==='clarify'||r?.kind==='note'||r?.kind==='test'||noteMode&&!/[?？]|为什么|还去|该不该|要不要|能不能|给我讲|依据是什么/.test(text)){
    const hasNumber=/(?:\d|零|[百千万]|吨|件|全都|都不能|打样.{0,8}天|都是客户)/.test(text)
    const addition=hasNumber||noteMode&&!hasPaper.test(text)?noteText(text):''
    const retained=noteMode&&note&&addition&&!/另有一份|换一份|取代原文|重新给你|整段更正/.test(text)?note+'\n':''
    correctNote(retained+addition,text);return
  }
  if(accepted.test(text)&&latest.object==='policy'){baseline(text);return}
  if(/^(?:那|再|所以|到底|未来|这|明天|明日|接下来).{0,16}(?:见|谈|去不去|怎么处理)|继续核|继续研判|核清订单|招商决策|还招吗|还值得谈|给我结论|回到约谈|转给招商|交给招商/.test(text)){
    baseline(text);return
  }
  if(receipt&&/改判|回访.*说|撤回|原话|为何变|哪一句/.test(text)){baseline(text);return}
  if(/别打|先不问|先停|暂不|暂停一下|等一等|等一下|等等|先别问/.test(text)){correctNote('',text);return}
  void request(text)
 }
 useEffect(()=>{
   if(mounted.current)return
   mounted.current=true
   if(route.focus==='minute'&&start.supplied)correctNote(start.supplied,'我有新纪要。'+start.supplied)
   else if(route.focus==='minute'&&!start.previously)correctNote('','先别打，我有一份纪要。')
   else if(start.sendOpening){send(heading);setItems(rows=>rows.length>1?rows.filter(r=>r.id!==start.first.id):rows)}
   else if(!start.direct)void request(heading,start.first)
   else if(latest.object==='call')add(sourceReply(b,h))
   return()=>{stream.current?.abort()}
 },[])
 useEffect(()=>{
    if(ownedChanged())return
    if(version.current!==h.latest.id){
      version.current=h.latest.id
      abort()
      if(h.receipt){
        const read=decision(h)
        add(uniqueLine({...read,relay:h.directTrial&&!a.pilot&&!a.impact,user:humanConfirmation.current||(proof||latest.object==='ready'?'核对无误，确认入库。':undefined),lookup:evidencePack(b,h)}))
        humanConfirmation.current='';put('');taking(false);byYear(false)
        if(h.crossCheck)void import('../atlas/engine.ts')
      }else add(uniqueLine({...finding(b,h),lookup:evidencePack(b,h)}))
    }
    function ownedChanged(){return owner.current!==issue}
 },[h.latest.id])
 useEffect(()=>{
   if(returned.current!==a.result?.id){
     returned.current=a.result?.id
     if(a.result){add({...recap(b,h),user:receiptsUser.current||'确认这轮回单，重新排一下。'});receiptsUser.current='';return}
   }
   if(trial.current!==a.pilot?.id){
     trial.current=a.pilot?.id
     if(a.pilot){add({...recap(b,h),user:agendaUser.current||'采纳建议，发起共享试单。'});agendaUser.current=''}
   }
 },[a.pilot?.id,a.result?.id])
 const status=useRef(h.appointment?.status)
 useEffect(()=>{
   if(status.current===h.appointment?.status)return
   const was=status.current
   const after=h.appointment?.status
   status.current=after
   if(!was||was==='open'&&after==='withdrawn'||a.verdict==='hold'&&after==='paused')return
   const line=after==='paused'?'约谈已暂缓，原来的核查事项仍保留。':after==='open'?was==='withdrawn'?'新的约谈已记进行动簿，原撤回记录已保留。':'已恢复原来的约谈安排。':''
   if(line)add(uniqueLine({object:'pause',line,summary:line,user:after==='paused'?'先缓一缓，等核实了再谈。':'确认跟进。'}))
 },[h.appointment?.status])
 useEffect(()=>{
   if(!items.length||!b.demo)return
   remember(key,{goal:issue,replies:items,question:heading,note,source,annual,topic,paused:stopped,version:h.latest.id,order:a.pilot?.id,outcome:a.result?.id})
 },[items,note,source,annual,topic,stopped])
 useEffect(()=>{
   function keys(e:KeyboardEvent){
     if(document.querySelector('[role=dialog]'))return
     if(e.key==='Escape'){if(consult)look(false);else if(select)inspect('');else if(edit){taking(false);type('')}else if(reading){abort();if(!latest.line)baseline()}return}
     if(e.key==='/'&&!['INPUT','TEXTAREA','SELECT','BUTTON'].includes((document.activeElement as HTMLElement)?.tagName)){
        e.preventDefault();input.current?.focus()
     }
   }
   document.addEventListener('keydown',keys)
   return()=>document.removeEventListener('keydown',keys)
 })
 const displayProof=visible.lookup?.length||visible.answer
 const gate=num(p.required,3)+' '+unit
 const whom=p.row.org.person.split(' · ')[0]
 const ready=latest.object==='ready'&&readingNote.kind==='ready'&&!!source.trim()
 const nextText=live?(manual?'你正在接听，发给'+whom+'…':'私下交给梦泽追问，或说“我来接听”…'):edit?'在这里更正原话…':noteMode?'粘贴纪要，或接着说周经理的原话…':proof?'要更正哪一项，或确认入库…':h.receipt?'追问刚才的变化，或换个条件再算…':'接着说，或随时补充新情况…'
 const trialInfo=latest.object==='trial'&&latest.amount!=null?designatedOrders(p,latest.amount):undefined
 const unlock=trialInfo?.shift?checkRestriction(desk,a,q,p.row,trialInfo.shift,latest.amount!,pct(trialInfo.covered.rate,p.rate)):undefined
 const playMeeting=(label:string)=>beginCall(label)
 const authorize=b.demo?<Button className="accept-call" icon={<Phone size={18}/>} onClick={()=>playMeeting('请回访'+p.buyer+'。')}>让梦泽回访</Button>:<Button onClick={()=>correctNote('','我来补充资料。')}>补充纪要</Button>
 const openNote=<Button kind="link" onClick={()=>correctNote('','先别打，我有纪要。')}>我有纪要</Button>
 const acceptButton=<Button icon={<Check size={18}/>} disabled={busy||!proof&&!ready} onClick={()=>void commit('核对无误，确认入库。')}>确认入库并重算</Button>
 const compareOpen=receipt&&h.directTrial&&!a.pilot&&!a.impact
 function action(){
  if(live)return transferAsked?<><Button onClick={()=>bridge.current.take?.(true)}>我来接听</Button><Button kind="link" onClick={()=>{reschedule.current=true;bridge.current.finish?.()}}>请他另约时间</Button></>:null
  if(!active||consult)return <button className="return-to-live" onClick={returnHere}><Undo2 size={17}/>回到当前对话</button>
  if(edit)return <Button kind="link" onClick={()=>{taking(false);type('');focus()}}>先不更正</Button>
  if(proof||ready)return <>{acceptButton}<Button kind="link" onClick={attention}>核对或更正</Button></>
  if(noteMode){
   if(readingNote.prior)return <Button onClick={()=>show({type:'evidence',id:readingNote.prior!.id})}>查看已核凭证</Button>
   if(readingNote.kind==='ask'&&!readingNote.uncertain&&readingNote.value!=null&&!readingNote.isYear)return <Button onClick={()=>correctNote(note,'确认是未来一年能转的数量。',true)}>确认是未来一年</Button>
   if(readingNote.needsRelease||readingNote.uncertain&&readingNote.value!=null)return <Button onClick={()=>measure(readingNote.value!)}>先按这个数试算</Button>
   if(readingNote.kind!=='empty')return <>{authorize}<Button kind="link" onClick={attention}>更正原话</Button></>
   return null
  }
  if(latest.object==='map'||latest.stopped||latest.refTurn&&latest.object==='quote')return null
  if(considering)return <><Button onClick={()=>void setGoal()}>采用这个目标</Button><Button kind="link" onClick={()=>rejectGoal()}>保持原目标</Button></>
  if(latest.object==='goal'&&latest.agenda?.applied){
    const next=council(b).rows[0]
    return next?.sid===q.sid?<Button onClick={()=>baseline('接着核对原委托。')}>接着核对原委托</Button>:<Button onClick={()=>void scheduleNext()}>交办{next.a.s.name}任务</Button>
  }
  if(latest.object==='policy'&&h.waiting)return <Button onClick={()=>baseline('就查这场约谈。')}>交给招商决策核订单</Button>
  if(proposing)return <><Button icon={<Check size={17}/>} disabled={!pressPlan?.valid||busy} onClick={()=>void machine.current.approve?.()}>采纳并发起试单</Button>
     <Button kind="link" onClick={()=>{machine.current.adjust?.();changeTerms(!adjusting)}}>{adjusting?'收起安排':'调整安排'}</Button></>
  if(doingReview)return acknowledgement?.expanded?null:<><Button disabled={!acknowledgement?.valid||busy} onClick={()=>void receiptBook.current.commit?.()}>确认回单并复盘</Button><Button kind="link" onClick={()=>add({...recap(b,h),user:'先不提交回单。'})}>暂不提交</Button></>
  if(a.pilot)return <Button onClick={()=>checkReceipt()}>核对试单回单</Button>
  if(latest.object==='assigned')return <><Button onClick={()=>go('cases',latest.ref,'base','assignment')}>查看这项委托</Button><Button kind="link" onClick={()=>go('journal')}>交接记录</Button></>
  if(a.impact){
    const candidate=council(b).rows[0]
    return <>{candidate.sid!==q.sid?<Button onClick={()=>void scheduleNext()}>{candidate.a.blocked[0]?.m==='power'?'交办电力核查':'交办'+candidate.a.s.name+'任务'}</Button>:<Button onClick={()=>go('insight',a.s.id,q.id)}>核对调整方案</Button>}<Button kind="link" onClick={()=>go('journal')}>交接记录</Button></>
  }
  if(latest.object==='trial')return unlock?<><Button onClick={unlock.show}>{unlock.old?'查看核查单':'拟一份许可核查单'}</Button>{trialInfo?.possible&&trialInfo.covered.diff!==0&&<Button kind="link" onClick={()=>measure(p.required,'至少放开多少才够？')}>算到约谈线</Button>}</>:
    <>{openNote}<Button kind="link" onClick={()=>baseline('回到原来的判断。')}>结束试算</Button></>
  if(latest.object==='project')return null
  if(h.waiting&&stopped)return <>{openNote}<Button kind="link" onClick={()=>stay(false)}>可以联系了</Button></>
  if(h.waiting)return <>{authorize}{openNote}<Button kind="link" onClick={()=>pauseContact()}>暂不联系</Button></>
  if(h.canRebook)return <Button onClick={arrange}>另约时间</Button>
  if(readyToChoose)return <><Button onClick={()=>pilot()}>先试共享打样</Button>
   <span className="inspect-choice" onMouseEnter={()=>previewLine(true)} onMouseLeave={()=>previewLine(false)} onFocus={()=>previewLine(true)} onBlur={()=>previewLine(false)}><Button kind="link" onClick={lineInstead}>继续核新线</Button></span></>
  if(latest.relay&&h.directTrial)return null
  if(compareOpen)return <><Button onClick={()=>pilot()}>拟共享打样试单</Button>{latest.object!=='park'&&<Button kind="link" onClick={()=>send('还有谁也在等打样？')}>看共同难题</Button>}</>
  if(a.verdict==='hold')return <><Button onClick={()=>go('insight',q.sid,q.id)}>查看本地能力</Button>{openNote}</>
  return <><Button onClick={()=>show({type:'brief',inquiry:q.id})}>准备会商单</Button>{openNote}</>
 }
 const title=latest.object==='policy'||latest.object==='pilot'||latest.object==='done'?'产业发展研判':latest.object==='call'||noteMode||proof||latest.object==='quote'?'产业信息助手':'招商决策'
 const citation=visible.object==='goal'?'任务顺序与依据':visible.object==='map'?'城市联系依据':visible.object==='policy'?'规划和企业反馈':visible.object==='verdict'?'重算依据':visible.object==='project'?'项目条件':'调阅的依据'
 const detail=latest.detail
 const panelPreview=()=>{
   const rows=visible.lookup??[]
   const facts=(visible.proof??[]).map(key=>b.facts.find(x=>x.id===key)).filter((x):x is NonNullable<typeof x>=>!!x)
   return <section className="open-lookups">
     <header><h2>{citation}</h2><IconButton label="收起依据" onClick={()=>look(false)}><X size={19}/></IconButton></header>
     <div className="lookup-content">
       {!!visible.answer&&<details><summary>{visible.model==='local'?'本地研判':'模型答复'}原文</summary><p><Type>{visible.answer}</Type></p></details>}
       {!!rows.length&&rows.map((r,i)=><details key={i} open={i===0&&!facts.length}><summary><Type>{r.name}</Type></summary>
         <p><Type>{r.text}</Type></p>
         <div className="lookup-links">{r.refs.map(id=>{
          const f=b.facts.find(x=>x.id===id)
          return f?<button key={id} onClick={()=>show({type:'evidence',id})}><Type>{b.orgs.find(o=>o.id===f.org)?.name} · {label(f.metric,a.s)}</Type></button>:null
         })}</div>
       </details>)}
       {facts.map(f=><button key={f.id} className="lookup-source" onClick={()=>show({type:'evidence',id:f.id})}>
          <b><Type>{b.orgs.find(o=>o.id===f.org)?.name}　{label(f.metric,a.s)}</Type></b>
          <span><Type>{mmdd(f.date)}　{f.quote}</Type></span>
       </button>)}
     </div>
   </section>
 }
 const consent=h.waiting&&!stopped&&!proof&&!live&&!noteMode&&!latest.stopped&&['finding','quote','threshold'].includes(latest.object)&&!(latest.refTurn&&latest.object==='quote')
 const question=considering?'按这个目标调整本期顺序吗？':latest.object==='goal'||latest.relay?'':proposing?'按这个排期发起试单吗？':doingReview?(acknowledgement?.expanded?'':(acknowledgement?.total??a.pilot?.participants?.length??'')+' 批回单核对好了吗？'):readyToChoose?'要先用本地设备试一轮吗？':live&&transferAsked?whom+'想直接和负责人沟通。现在接听吗？':proof?'按这份原话更新，再重算约谈条件吗？':ready?'核对无误后，用这份纪要重算吗？':noteMode||live||latest.object==='trial'||latest.object==='map'||a.pilot||a.impact||latest.object==='policy'?'':latest.object==='project'&&reading?'':consent?'要我向'+p.buyer+'核实吗？':compareOpen?'要我拟一轮共享打样吗？':''
 const actions=action()
 useEffect(()=>{
    if(!active||consult||moving||!question||latest.ask===question&&(!consent||latest.proposal?.endsWith(topic)))return
    patch(latest.id,{ask:question,proposal:consent?'准备问'+whom+'，'+topic:undefined})
 },[active,consult,moving,question,latest.id,consent,topic])
 return <div className={'commission-room'+(live?' has-call':'')+(noteMode?' has-minute':'')} data-presentation={visible.object}
   onDragOver={e=>{if(e.dataTransfer.types.includes('Files')){e.preventDefault();e.dataTransfer.dropEffect='copy';showDrop(true)}}}
   onDragLeave={e=>{if(e.relatedTarget instanceof Node&&e.currentTarget.contains(e.relatedTarget))return;showDrop(false)}}
   onDrop={e=>{e.preventDefault();showDrop(false);const f=e.dataTransfer.files[0];if(f)void attach(f)}}>
  {overFile&&<div className="drop-sheet"><FileText size={32}/><Type>松开，核对{p.buyer}的纪要</Type></div>}
  <header className="commission-top">
   <div className="mission-question"><span className="human-dot"><Type>{b.owner.at(0)}</Type></span><h1 title={heading}><Type>{heading.length<=23?heading:whyPriority.test(heading)?a.s.name+' · 本期优先事项':inspectSource.test(heading)?a.s.name+' · 企业资料核对':p.lead+' · '+a.s.line+'约谈'}</Type></h1></div>
   <div className="accompany">
    <button onClick={showRecord}><History size={18}/><Type>项目记录</Type></button>
    {task&&<button onClick={()=>show({type:'issueSlip',inquiry:q.id})}><FileText size={18}/><Type>交办单</Type></button>}
    <button onClick={()=>go('cases',q.id,'base','record')}><Archive size={18}/><Type>项目档案</Type></button>
   </div>
  </header>
  <div className="one-reply">
   <section className="discussion">
    <ThreadLog items={items} inspected={active&&consult?latest.id:select} reading={consult} activeJob={!!reading} lock={live}
      stop={()=>{abort()}} choose={(entry,open)=>{
        if(live)return
        if(open){const closing=entry===visible&&consult;inspect(entry===latest?'':entry.id);look(!closing)}
        else{inspect(entry===visible?'':entry.id);look(false)}
      }}>
    {moving&&<div className="proof-action"><button onClick={()=>freeze(!frozen)}><Type>{frozen?'继续测算':'暂停测算'}</Type></button></div>}
    {!moving&&(question||actions)&&<div className={'need-person '+(consent?'consent':'')}>
      {active&&!consult&&question&&<h2><Type>{question}</Type></h2>}
      {active&&!consult&&consent&&(editingTopic?<form className="edit-question" onSubmit={e=>{e.preventDefault();changeTopic(topic.trim()||defaultTopic);openTopic(false)}}>
        <textarea aria-label="回访问题" value={topic} onChange={e=>changeTopic(e.target.value)} maxLength={160} rows={2} autoFocus/><Button type="submit" kind="link">确定</Button>
      </form>:<button className="ask-this" onClick={()=>openTopic(true)}><span><Type>模拟回访 · {whom}</Type></span><Prose>{topic}</Prose><PencilLine size={15}/></button>)}
      {!editingTopic&&<div className="ask-response">{actions}</div>}
    </div>}
    </ThreadLog>
   </section>
   <div className="object-plane" ref={field} data-active={consult?'lookup':boardIdentity}>
      <div className="ambient-film"/>
      {live?<div className="object-entry w-conversation-call"><Context.Provider value={{...desk,back:()=>closeCall()}}>
        <Call bridge={bridge.current} p={{type:'call',inquiry:q.id,org:p.row.org.id,topic:topic!==defaultTopic?topic:p.anchor?.question,asWritten:topic!==defaultTopic}}/>
      </Context.Provider></div>:consult?panelPreview():doingPress?<div className="inplace-press">
        <PressRoom fields={{...taskDraft(b,a,'pilot',q),adopt:true}} desk={machine.current}/>
       </div>:doingReview?<div className="inplace-return">
        <Receipts task={a.pilot!} cancel={()=>add({...recap(b,h),user:'先不提交回单。'})} desk={receiptBook.current}/>
       </div>:inPark?<SharedWork h={h} revisit={()=>{if(lastVerdict){inspect(lastVerdict.id);look(false)}}}/>:<div className="object-entry" key={['map','park'].includes(visible.object)?visible.object:visible.id+'-'+visible.object}>
       <Field h={h} s={alternative&&lastVerdict?lastVerdict:visible} active={active&&!alternative} settled={settled} motion={{focus:setMotion,freeze:frozen}} reading={active?readingNote:visible.quoted?minute(b,p,visible.quoted):undefined}
         source={source} setSource={setSource} onEdit={()=>active?attention():returnHere()} tryValue={n=>active&&measure(n,undefined,true)}/>
      </div>}
   </div>
  </div>
  <form className="conversation-input" onSubmit={e=>{e.preventDefault();send(draft)}}>
    <Mark size={33}/>
    <textarea rows={1} aria-label="接着委托或插话" placeholder={nextText} value={draft} ref={input} maxLength={1700}
     onChange={e=>type(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&!e.shiftKey){e.preventDefault();send(draft)}}}/>
    {!live&&<><input className="file-select" aria-label="读取纪要文件" style={{display:'none'}} type="file" ref={fileInput} accept={allowed} onChange={e=>{const f=e.target.files?.[0];if(f)void attach(f);e.target.value=''}}/>
      <button className="hold-clip" type="button" aria-label="添加走访纪要" title="添加走访纪要　DOCX、TXT、CSV、MD" onClick={()=>fileInput.current?.click()}><Paperclip size={22}/></button></>}
    {!draft&&!live&&!noteMode&&!proof&&p.active&&['finding','quote','verdict','hold','pause','threshold'].includes(latest.object)&&<button className="wait-case" type="button" onClick={()=>invoke(desk,p,{kind:p.active?.status==='paused'?'resume':'pause'})}><Clock3 size={17}/><Type>{p.active.status==='paused'?'恢复约谈':'暂缓约谈'}</Type></button>}
    <IconButton type="submit" label="发出指令" disabled={busy||!draft.trim()&&!edit}><ArrowUp size={22}/></IconButton>
  </form>
 </div>
}
