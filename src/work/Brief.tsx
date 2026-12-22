import {Check,Clock3,FileText,NotebookPen,Phone,ScanSearch,Timer,Warehouse,Zap} from 'lucide-react'
import {useDesk} from '../store.tsx'
import {Type,Prose} from '../Type.tsx'
import {Button,CallButton} from '../ui.tsx'
import {invoke} from './dispatch.ts'
import {pivot} from '../../shared/dispatch.ts'
import {initiative} from '../../shared/initiative.ts'
import {focusGoal} from '../../shared/planning.ts'
import {proposal,directionSheet} from '../../shared/mandate.ts'
import {assess,priority,type Assessment} from '../../shared/analysis.ts'
import {onFile,routeLine,away,city,findOrg,sideNotes} from '../../shared/flows.ts'
import {num,mmdd,pct} from '../../shared/format.ts'
import type {Inquiry} from '../../shared/types.ts'
import {AgentName} from '../strategy/Literature.tsx'
import {LinePreview} from '../model/LinePreview.tsx'
import {Utilities} from '../model/Utilities.tsx'
import {ProductMark} from '../model/ProductMark.tsx'
import {GateCondition} from '../strategy/Briefing.tsx'
import {taskDraft} from '../plans.ts'
import './brief.css'

/** The choice of investigation comes from the local objective and available
 * evidence. If a statutory or physical constraint blocks the project, it is
 * shown before any positive conclusion about volume. */
export function useBrief(q:Inquiry,a:Assessment){
 const {b}=useDesk()
 const p=pivot(b,q)
 const issue=directionSheet(b,q)
 const current=issue&&!issue.outdated?issue.last:undefined
 const memo=onFile(b,q.sid,q)
 const active=focusGoal(b)
 const partner=memo?.match?b.orgs.find(o=>o.id===memo.match&&o.sid===q.sid):undefined
 const candidate=partner?.id===a.lead?.id&&partner
 const other=partner&&!candidate
 const picked=memo?city(away(memo.link)):''
 const groups=a.orgs.filter(o=>o.kind==='招商线索')
 const i=initiative(a)
 const opening=!!a.blocked.length
 const skills=!opening&&active==='skills'&&priority(a).matching
 const live=proposal(b,q.sid)
 const primary=a.lead?.name??'项目方'
 const question=current&&(current.version===q.versions.at(-1)?.id&&current.title===live.title)?current.title:live.title
 const stage=opening?'power':skills?'skill':p?.decisive?'volume':'base'
 const head=opening?(a.blocked.length>1?'两项承接条件都要补齐':a.blocked[0].m==='power'?'厂房够用，接电还要等园区确认':'先核可交付面积，再谈开工时间'):skills?'先查'+a.s.process+'慢在哪里，再决定引不引设备':
   p?.active?.status==='paused'?'约谈已暂缓，先核可转量':
   p?.decisive?candidate?'先找'+primary+'，约谈前还差一个数':
   other?partner.name+'可作备选，新线仍需核单':
   memo?'先查'+picked+'的企业，再核本地订单':
   '能不能约谈，取决于'+p.buyer+'的订单':a.title
 const amount=p?.decisive?
   p.buyer+'报了 '+num(p.gross,3)+' '+p.unit+'外协。只算其他企业，能覆盖新线的 '+pct(100*p.base/p.cap)+'。':a.line
 const detail=opening?live.reason:skills?live.reason:
   p?.decisive&&candidate?'已在'+picked+'匹配到'+primary+'。'+p.buyer+'报的是外协总量，不能全当成可转订单。':
   p?.decisive&&other?primary+'的项目条件仍单独计算。'+p.buyer+'的可转量尚未核实。':amount
 return {p,issue,current,memo,partner,picked,groups,i,opening,skills,live,primary,question,stage,head,detail}
}
export type Brief=ReturnType<typeof useBrief>

function Capacity({a}:{a:Assessment}){
 const {show}=useDesk()
 if(a.resources.some(r=>r.rest==null))return null
 return <div className="balance-capacity">
   {a.resources.map(r=><button key={r.m} onClick={()=>show({type:'calculation',proof:{
     title:(r.m==='power'?'电力':'厂房')+'余量',value:num(r.rest,3)+(r.m==='power'?' kVA':' ㎡'),
     expression:num(r.available.n)+' − '+num(r.need)+' = '+num(r.rest,3),
     note:(a.park?.name||'园区')+'可用量扣除'+(a.lead?.name||'项目方')+'本轮需求。',refs:r.refs
   }})}>{r.m==='power'?<Zap size={18}/>:<Warehouse size={18}/>}<Type>{r.m==='power'?'电力':'厂房'}余 {num(r.rest,3)}{r.m==='power'?' kVA':' ㎡'}</Type></button>)}
 </div>
}
function TestPartners({a}:{a:Assessment}){
 const {show,go}=useDesk()
 const w=a.slow[0],max=Math.max(1,...a.waits.map(w=>w.current),...a.waits.map(w=>w.target))
 if(!w)return null
 return <div className="peer-time">
   <div className="peer-head"><Timer size={19}/><Type>{a.s.process}用时</Type></div>
   <button className="peer-days" onClick={()=>show({type:'evidence',id:w.refs[0]})}>
      <Type>{w.org.name}</Type>
      <div><span style={{width:w.current/max*100+'%'}}/><i style={{left:w.target/max*100+'%'}}/></div>
      <b><Type>{num(w.current)} 天</Type></b>
   </button>
   <div className="peer-basis">
    <b><Type>期望 {num(w.target)} 天</Type></b>
    <Type>{a.waits.length===1?'只有一家提供了用时，还要再问一家。':'已有 '+a.waits.length+' 家反馈。'}</Type>
   </div>
   {!!a.provider&&<button className="peer-local" onClick={()=>go('files',a.provider!.id)}>
     <ProductMark sector={a.s} size={48} index={0}/><div><strong><Type>{a.provider.name}</Type></strong><p><Type>{a.provider.about}</Type></p></div>
   </button>}
 </div>
}
export function IncomingWork({q,a,w,proof,exchange}:{q:Inquiry,a:Assessment,w:Brief,proof:()=>void,exchange:()=>void}){
 const desk=useDesk()
 const {show}=desk
 const {p,opening,skills,primary}=w
 const previous=q.versions.at(-2)
 const open=()=>p?invoke(desk,p,{kind:'note'}):proof()
 return <section className={'paper summary-box live-work '+w.stage} key={w.stage+(w.memo?.id??'')}>
    <div className="summary-heading row spread">
      <AgentName office="decision" detail={(skills?'技术协作':primary)+' · '+a.s.name} size={45}/>
      <button className="live-source" onClick={proof}><ScanSearch size={17}/><Type>{a.relevant.length} 条测算依据</Type></button>
    </div>
    <h2><Type>{w.head}</Type></h2>
    <p><Type>{w.detail}</Type></p>
    {opening?<div className="summary-utilities"><Utilities a={a} q={q} p={q.plan}/></div>:skills?<TestPartners a={a}/>:<>
      <LinePreview a={a} previous={previous} onTry={open}/>
      <Capacity a={a}/>
    </>}
    {opening&&a.load!=null&&<button className="other-proof" onClick={proof}><Check size={16}/><Type>订单覆盖 {pct(a.load,a.rate)}，达到 {pct(a.rate)} 的约谈线。</Type></button>}
    {skills&&<button className="other-proof" onClick={proof}><Type>{primary}现有订单覆盖 {pct(a.load,a.rate)}，单独保留约谈判断。</Type></button>}
    {!!w.partner&&w.partner.id!==a.lead?.id&&<button className="other-proof" onClick={()=>exchange()}><Type>对照{w.partner.name}与{primary}的条件</Type></button>}
 </section>
}
export function NextInvestigation({w,a,q}:{w:Brief,a:Assessment,q:Inquiry}){
 const d=useDesk()
 const {b,go,show}=d
 const {p,i,opening,skills}=w
 if(opening){
    const r=a.blocked[0],site=a.park
    const topic=a.gaps.find(g=>g.org.id===site?.id&&g.metric===r.m)
    const existing=i.existing
    return <div className="paper gap-prompt call-sheet">
      <AgentName office="info" detail={(site?.name||'对接园区')+' · '+(site?.person?.split(' · ')[0]||'配套核查')}/>
      <h3><Type>{w.live.question}</Type></h3>
      <p><Type>{w.live.check}</Type></p>
      <div className="row wrapline">
        <Button onClick={()=>existing?show({type:'task',id:existing.id}):show({type:'newTask',fields:taskDraft(b,a,'verify',q,topic)})}>{existing?'跟进这次核查':'交办核查'}</Button>
        {site&&<Button kind="link" onClick={()=>show({type:'write',org:site.id,metric:r.m})}>补充园区答复</Button>}
      </div>
    </div>
 }
 if(skills){
   const o=i.probe??a.provider
   return <div className="paper gap-prompt call-sheet">
     <AgentName office="info" detail={o?(o.name+' · '+(o.person?.split(' · ')[0]||'企业回访')):'核条件'}/>
     <h3><Type>{i.probe?'再问'+o!.name+'，拿到'+a.s.process+'报告要等几天？':w.live.question}</Type></h3>
     <p><Type>{i.probe?'先分清是个别订单延误，还是多家企业都缺这项服务。':w.live.check}</Type></p>
     <div className="row wrapline">
       {i.probe?<CallButton org={o!.id} inquiry={q.id} topic={i.question}>回访{o!.name}</CallButton>:<Button onClick={()=>go('insight',a.s.id,q.id)}>看服务方案</Button>}
     </div>
   </div>
 }
 if(!p)return null
 const extra=w.current?.docs.some(id=>w.live.service?.id===id)&&a.slow.length>0
 return <div className="paper gap-prompt call-sheet">
   <button className="gap-party" onClick={()=>go('files',p.row.org.id)}><AgentName office="info" detail={p.buyer+' · '+(p.row.org.person.split(' · ')[0]||'企业回访')} size={43}/></button>
   <h3><Type>扣除指定采购和长协，未来一年能转回本地多少？</Type></h3>
   <GateCondition a={a}/>
   {extra&&<p className="also-ask"><Type>再问{a.s.process}要等几天，和另外 {a.slow.length} 家交叉核对。</Type></p>}
   <div className="row wrapline">
     <Button onClick={()=>invoke(d,p,{kind:'call'})} icon={b.demo?<Phone size={17}/>:undefined}>{b.demo?'回访'+p.buyer:'补充记录'}</Button>
     <Button kind="link" onClick={()=>invoke(d,p,{kind:'note'})}>我有纪要</Button>
   </div>
 </div>
}
