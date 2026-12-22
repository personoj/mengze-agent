import { ReviewOrder } from './freight/ReviewOrder.tsx'
import { FirstOrder } from './model/FirstOrder.tsx'
import { ProofTable } from './press/ProofTable.tsx'
import { Receipts,DeliveryRecord,sampleRecords } from './press/Receipt.tsx'
import { useState } from 'react'
import { ArrowRight, CalendarDays, Check, CircleCheck, CirclePause, CirclePlay, FileText, PencilLine, UserRound } from 'lucide-react'
import { assess, diagnose } from '../shared/analysis.ts'
import { daysDiff, fullDate, mmdd, num, pct, plus, relative, time, today } from '../shared/format.ts'
import type { Action, ActionKind, Book, Outcome } from '../shared/types.ts'
import type { ActionDraft } from '../shared/schema.ts'
import { TaskIcon } from './Home.tsx'
import { Badge, Button, CallButton, Dot, Empty, Field, IconButton, Mark, OrgLink, PageTitle, Sheet, Sources } from './ui.tsx'
import { useDesk } from './store.tsx'
import './tasks.css'
const statuses:Record<Action['status'],string>={open:'待跟进',paused:'已暂停',done:'已完成',withdrawn:'已撤回'}
export const kinds:Record<ActionKind,string>={pilot:'共享试单',verify:'调查核实',meet:'项目约谈',monitor:'跟踪复核',upgrade:'本地技改',custom:'其他行动'}
function fieldsFor(t:Action):ActionDraft{
  const {id,status,createdAt,outcome,version,...fields}=t
  return {type:'action',...fields}
}
export { Agenda as Tasks } from './memory/Agenda.tsx'
export function TaskForm({fields,edit}:{fields:ActionDraft,edit?:string}){
  const {b,save,busy,back,show,toast,clear}=useDesk()
  const [data,set]=useState<ActionDraft>(fields)
  const s=b.sectors.find(s=>s.id===data.sid)!
  const a=assess(b,s.id)
  const patch=(p:Partial<ActionDraft>)=>set(old=>({...old,...p}))
  const enabled=!!(data.title.trim()&&data.owner.trim()&&data.note.trim()&&data.due&&(data.kind!=='pilot'||data.target!=null&&data.target>=0))
  const pilot=data.kind==='pilot'
  async function submit(){
    if(!enabled)return
    const next=await save(edit?{type:'editAction',action:edit,owner:data.owner,due:data.due,note:data.note,title:data.title}:data)
    if(!next)return
    if(edit){back();toast('已更新安排');return}
    clear();show({type:'task',id:next.actions.at(-1)!.id})
    toast(data.adopt?'已采纳并记入行动簿':'已记入行动簿')
  }
  return <Sheet title={edit?'调整安排':pilot?'发起试单':data.adopt?'采纳并跟进':'新建行动'} sub={s.name+'　·　'+kinds[data.kind]} footer={<><Button kind="quiet" onClick={back}>取消</Button><Button loading={busy} disabled={!enabled} icon={<Check size={17}/>} onClick={submit}>{edit?'保存安排':data.adopt?'采纳并新建行动':pilot?'确认发起试单':'加入行动簿'}</Button></>}>
    <div className="grid-2">
      {!edit&&!fields.inquiry&&!fields.refs.length&&<>
        <Field name="关联产业"><select value={data.sid} onChange={e=>patch({sid:e.target.value,org:undefined})}>{b.sectors.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <Field name="对接主体"><select value={data.org||''} onChange={e=>patch({org:e.target.value||undefined})}><option value="">跨企业行动</option>{b.orgs.filter(o=>o.sid===s.id).map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></Field>
      </>}
      <Field name="要做的事" wide><input value={data.title} placeholder="例如，核实设备闲置时间" maxLength={140} onChange={e=>patch({title:e.target.value})}/></Field>
      <Field name="经办人"><input value={data.owner} maxLength={36} onChange={e=>patch({owner:e.target.value})}/></Field>
      <Field name={pilot?'复盘日期':'跟进日期'}><input type="date" value={data.due} onChange={e=>patch({due:e.target.value})}/></Field>
      {pilot&&<Field name={s.process+'目标天数'} wide>
        <div className="row wrapline"><input type="number" min={0} value={data.target??''} disabled={!!edit} onChange={e=>patch({target:e.target.value===''?undefined:+e.target.value})} style={{maxWidth:115}}/><span className="muted">天　·　需求调查均值 {num(a.waitAvg)} 天</span></div>
      </Field>}
      <Field name="具体安排与验收方式" wide><textarea value={data.note} maxLength={1500} rows={4} onChange={e=>patch({note:e.target.value})} placeholder="要问谁、拿到什么、用什么指标复盘…"/></Field>
      {pilot&&<div className={'wide '+(a.readiness?'capacity-fit':'capacity-warn')}>
        {a.trialHours!=null?<>{a.testBatches} 批 × {num(a.batchHours.n)} 小时，需 {num(a.trialHours)} 小时。现有 {num(a.slots.n)} 小时。{!a.readiness&&'机时不足或未核实，建议先调整规模。'}</>:'每批用时未核实，请先与服务方确认排期。'}</div>}
      {!!data.refs.length&&<div className="action-evidence"><FileText size={16}/>随行动保留 {data.refs.length} 条依据{data.inquiry?'和本版研判':''}</div>}
    </div>
  </Sheet>
}
function Report({task:t,cancel}:{task:Action,cancel:()=>void}){
  const {b,save,show,go,busy,toast}=useDesk()
  const [summary,setSummary]=useState('')
  const [days,setDays]=useState(''),[count,setCount]=useState(''),[pass,setPass]=useState(''),[cost,setCost]=useState('')
  const a=assess(b,t.sid)
  const isPilot=t.kind==='pilot'
  const validCount=!!(count&&pass)&&+count>0&&+pass>=0&&+pass<=+count&&Number.isInteger(+count)&&Number.isInteger(+pass)
  const budget=t.plannedCost!=null&&cost!==''&&+cost>t.plannedCost
  const valid=!!summary.trim()&&(!isPilot||(days!==''&&+days>=0&&validCount&&(!cost||+cost>=0)))
  const enabled=valid&&!busy
  async function submit(){
    if(!enabled)return
    const next=await save({type:'finish',action:t.id,result:{summary,days:days?+days:undefined,count:count?+count:undefined,pass:pass?+pass:undefined,cost:cost?+cost:undefined}})
    if(!next)return
    toast(isPilot?'试单已复盘，优先行动已更新':'已记录结果')
    if(isPilot)go('insight',t.sid,t.inquiry)
    else cancel()
  }
  function fill(good:boolean){
    setCount('3');setPass(good?'3':'2');setDays(String(good?Math.max(1,(t.target??7)-1):(t.target??7)+4));setCost(good?'2.1':'2.5')
    setSummary(good?'三家各试一批，按预留机时完成，均通过验收。建议增加旺季样本。':'试排遇到两次插单，一批返工后仍未验收。需要核对排队时长与工艺原因。')
  }
  return <Sheet width="side" title={isPilot?'这次试单，效果怎么样？':'记录实际结果'} sub={t.title} footer={<><Button kind="quiet" onClick={cancel}>返回</Button><Button loading={busy} disabled={!enabled} onClick={submit}>{isPilot?'完成复盘并调整策略':'完成行动'}</Button></>}>
    <div className="vstack">
      {isPilot&&<>
        <div className="task-target"><span>{a.s.process}目标</span><b>{num(t.target)} 天内</b><span>调查均值 {num(t.baseline??a.waitAvg)} 天</span>{t.plannedCost!=null&&<span>预算 {num(t.plannedCost)} 万元</span>}</div>
        {b.demo&&<div className="sample-actions"><span>填入演练结果</span><button onClick={()=>fill(true)}>按期交付</button><button onClick={()=>fill(false)}>仍有延误</button></div>}
        <div className="grid-2">
          <Field name={'平均'+a.s.process+'周期（天）'}><input type="number" min={0} value={days} onChange={e=>setDays(e.target.value)}/></Field>
          <Field name="实际支出（万元，可选）"><input type="number" min={0} value={cost} onChange={e=>setCost(e.target.value)}/></Field>
          <Field name="试单批次"><input type="number" min={1} value={count} onChange={e=>setCount(e.target.value)}/></Field>
          <Field name="通过验收批次"><input type="number" min={0} max={count} value={pass} onChange={e=>setPass(e.target.value)}/></Field>
        </div>
        {!!count&&!!pass&&!validCount&&<p className="redtext">请核对批次，总数应大于零且不小于通过数。</p>}
      </>}
      <Field name="结果与下一步"><textarea rows={5} maxLength={1000} placeholder="发生了什么，哪些判断需要改变？" value={summary} onChange={e=>setSummary(e.target.value)}/></Field>
      {isPilot&&valid&&<div className="method-focus">{budget?'超出预算，需复核成本再确定下一步。':+days<=(t.target??7)&&+pass===+count?(+count>=a.rules.samples?'达到目标，建议增加样本，复核稳定性。':'本批达标，建议补足 '+a.rules.samples+' 批样本再扩围。'):'本轮未达成全部要求，转入排队与技改核查。'}</div>}
    </div>
  </Sheet>
}
export function TaskPanel({id,report,sample:fromShelf}:{id:string,report?:boolean,sample?:number}){
  const {b,busy,save,toast,show,back,go}=useDesk()
  const t=b.actions.find(t=>t.id===id)!
  const [sample,inspection]=useState<number|undefined>(fromShelf)
  const [mode,setMode]=useState<'view'|'finish'|'pause'>(report?'finish':'view')
  const [reason,setReason]=useState('')
  const q=b.inquiries.find(x=>x.id===t.inquiry), s=b.sectors.find(x=>x.id===t.sid)!
  const version=q?.versions.find(v=>v.id===t.version)
  const origin=version&&q?.versions.at(-1)?.id!==version.id
  const newest=q?.versions.at(-1)
  const editable=t.status==='open'||t.status==='paused'
  const diary=b.diary.filter(d=>d.action===id).toReversed()
  const pilot=t.kind==='pilot'
  async function toggle(){
    if(!reason.trim())return
    const next=await save({type:'pause',action:id,reason,resume:t.status==='paused'})
    if(next){setMode('view');toast(t.status==='paused'?'已恢复跟进':'已暂停跟进')}
  }
  if(sample!=null&&t.outcome?.deliveries?.length)return <ProofTable task={t} lines={sampleRecords(b,t,true)} index={sample} open={i=>{if(i==null&&fromShelf!=null)back();else inspection(i)}} returnText={fromShelf!=null?'返回复盘':undefined}/>
  if(mode==='finish'&&pilot&&t.participants?.length&&s.name==='食品包装')return <Receipts task={t} cancel={()=>setMode('view')}/>
  if(mode==='finish'&&t.repeatOf)return <ReviewOrder task={t} cancel={()=>setMode('view')}/>
  if(mode==='finish'&&t.followTrial)return <FirstOrder task={t} cancel={()=>setMode('view')}/>
  if(mode==='finish')return <Report task={t} cancel={()=>setMode('view')}/>
  if(mode==='pause')return <Sheet title={t.status==='paused'?'恢复跟进':'暂停跟进'} width="side" footer={<><Button kind="quiet" onClick={()=>setMode('view')}>返回</Button><Button onClick={toggle} loading={busy} disabled={!reason.trim()}>确认</Button></>}>
    <Field name="留给下一位经办人的理由"><textarea autoFocus rows={5} maxLength={240} value={reason} onChange={e=>setReason(e.target.value)}/></Field>
  </Sheet>
  const footer=editable?<><Button kind="quiet" onClick={()=>setMode('pause')} icon={t.status==='paused'?<CirclePlay size={16}/>:<CirclePause size={16}/>}>{t.status==='paused'?'恢复跟进':'暂停'}</Button>
    <Button kind="border" onClick={()=>show({type:'newTask',fields:fieldsFor(t),edit:id})}><PencilLine size={15}/>调整安排</Button>
    {t.status==='open'&&<Button onClick={()=>setMode('finish')}>{pilot?'记录试单结果':t.followTrial?'核对首笔采购':t.repeatOf?'核对采购与签收':'完成并记录'}</Button>}</>:<Button onClick={()=>go('insight',t.sid,t.inquiry)} kind="light">查看最新策略 </Button>
  return <Sheet width="side" title="行动详情" sub={s.name+' · '+kinds[t.kind]} footer={footer}>
    <div className="task-detail vstack">
      <div className="row"><TaskIcon a={t}/><h2 className="flex1">{t.title}</h2><Badge tone={t.status==='withdrawn'?'red':t.status==='paused'?'gold':''}>{statuses[t.status]}</Badge></div>
      <div className="task-info"><div><UserRound size={16}/>{t.owner}</div><div><CalendarDays size={16}/>{fullDate(t.due)}</div>{t.org&&<OrgLink id={t.org}/>}</div>
      {!!(origin&&version&&newest&&q&&t.kind==='meet'&&['paused','withdrawn'].includes(t.status))&&<div className="agenda-evidence">
        <div className="row spread"><b>{t.status==='withdrawn'?'原约谈已撤回':'约谈已暂停'}</b><button onClick={()=>show({type:'change',inquiry:q.id,prev:version.id})}>回看变化</button></div>
        {newest.load!==version.load&&version.load!=null&&newest.load!=null&&<div className="row score"><s>{pct(version.load)}</s><ArrowRight size={17}/><strong>{pct(newest.load)}</strong><span>订单覆盖率</span></div>}
        <p>{newest.title}。{newest.line}</p>
      </div>}
      <p className="paragraph">{!editable&&!t.outcome?'原安排　':''}{t.note}</p>
      {pilot&&<div className="task-target"><span>{s.process}目标</span><b>{num(t.target)} 天内</b></div>}
      {t.status==='open'&&t.kind==='verify'&&t.org&&!t.followTrial&&<div className="row wrapline"><CallButton org={t.org} inquiry={t.inquiry} topic={t.note} task={t.id} kind="border"/>{b.demo&&<Button kind="link" onClick={()=>show({type:'write',org:t.org,task:t.id})}>补录结果</Button>}</div>}
      {t.outcome&&<div className="task-outcome"><div className="row"><CircleCheck size={18}/><b>实际结果</b><span className="muted">{mmdd(t.outcome.at)}</span></div>
        {t.outcome.days!=null&&<div className="row wrapline"><b>平均 {num(t.outcome.days)} 天</b>{t.outcome.pass!=null&&<span>通过 {t.outcome.pass} / {t.outcome.count} 批</span>}{t.outcome.cost!=null&&<span>{num(t.outcome.cost)} 万元</span>}</div>}
        {t.outcome.purchaseFact&&<Button kind="link" size="sm" onClick={()=>show({type:'evidence',id:t.outcome!.purchaseFact!})}>查看采购凭证 </Button>}
        <DeliveryRecord task={t} inspect={inspection}/><p>{t.outcome.summary}</p>
      </div>}
      {q&&<div className="task-source"><div className="row spread"><b>{origin?'当时的判断':'关联研判'}</b><button onClick={()=>go('cases',q.id)}>查看现在 </button></div>
        <p>{version?.title??q.question}</p><span className="muted">{version?.line}</span></div>}
      <Sources ids={t.refs} caption="行动依据" max={5}/>
      {!!diary.length&&<><hr/><h3>跟进记录</h3><div className="trace-list">{diary.map(d=><div key={d.id} className="trace-item"><span>{mmdd(d.at)} {time(d.at)} · {d.actor}</span><b>{d.title}</b><p>{d.detail}</p></div>)}</div></>}
    </div>
  </Sheet>
}
