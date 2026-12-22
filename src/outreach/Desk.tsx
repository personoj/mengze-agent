import {useId,useState,useEffect} from 'react'
import { Check, ChevronLeft, ChevronRight, Clock3, Copy, FileCheck2, FileSearch2, MapPin, MessageSquareText, Phone } from 'lucide-react'
import {useDesk} from '../store.tsx'
import {num,plus,today,unique} from '../../shared/format.ts'
import type {Assessment} from '../../shared/analysis.ts'
import type {Inquiry,Plan} from '../../shared/types.ts'
import type {Visit} from '../../shared/outreach.ts'
import {outreach} from '../../shared/outreach.ts'
import {isScenario,scenarioWords} from '../../shared/agent.ts'
import {Type} from '../Type.tsx'
import {Badge,Button,CallButton,Empty,IconButton,Mark,Sources} from '../ui.tsx'
import {materialSound} from '../sounds.tsx'
import {taskDraft} from '../plans.ts'
import {Emblem} from './Emblem.tsx'
import './desk.css'

type Props={
  list:Visit[],selected:number,choose:(n:number)=>void
}
type Face={a:Assessment,item:Visit,small?:boolean}
function InkWaves(){
  const key=useId().replace(/\W/g,'')+'path'
  return <svg viewBox="0 0 720 210" preserveAspectRatio="none" className="visit-waves" fill="none" aria-hidden="true">
    <defs><linearGradient id={key}>
      <stop stopColor="white" stopOpacity="0"/><stop offset=".47" stopColor="currentColor" stopOpacity=".36"/><stop offset="1" stopColor="currentColor" stopOpacity=".81"/>
    </linearGradient></defs>
    {Array.from({length:21},(_,i)=><path key={i} d={'M-24 '+(196+i*1.18)+' C160 '+(119+i*8.4)+' 262 '+(240+i*1.3)+' 403 '+(129+i*5.7)+' S644 '+(174+i*5.8)+' 743 '+(82+i*5.9)} stroke={'url(#'+key+')'} strokeWidth=".76"/>)}
  </svg>
}

function CardFace({a,item,small}:Face){
  return <div className={'contact-face role-'+item.role+(small?' action-thumb':'')}>
    <InkWaves/>
    <div className="contact-info">
      <div className="visiting-place"><MapPin size={small?13:16}/><Type>{item.place}</Type></div>
      <h2><Type>{item.o.name}</Type></h2>
      <div className="visiting-person"><b><Type>{item.who}</Type></b><i/><span><Type>{item.position}</Type></span></div>
    </div>
    <div className="contact-emblem"><Emblem a={a} item={item}/></div>
  </div>
}

export function VisitCard({a,q,p,list,selected,choose}:Props&{a:Assessment,q:Inquiry,p:Plan}){
  const {b,show,go,toast}=useDesk()
  const [copied,copyDone]=useState(false)
  const [why,display]=useState(false)
  const item=list[selected]
  useEffect(()=>{
    if(window.innerWidth>880)return
    const frame=requestAnimationFrame(()=>{
      const desk=document.querySelector('.visit-desk')
      if(!desk)return
      const rect=desk.getBoundingClientRect()
      const hidden=rect.bottom+73-innerHeight
      if(hidden>0&&rect.top>72)window.scrollBy({top:Math.min(hidden,rect.top-56),behavior:'smooth'})
    })
    return()=>cancelAnimationFrame(frame)
  },[])
  const count=list.length
  if(!item)return <div className="paper"><Empty title="暂无匹配的企业线索"><Button onClick={()=>show({type:'org',sid:a.s.id})}>新建主体档案</Button></Empty></div>
  const {o,role,refs}=item
  const scenario=isScenario(p)
  const existing=a.actions.find(t=>t.org===o.id&&['open','paused'].includes(t.status)&&
    (t.note===item.question||t.title===o.name+' · '+item.topic||o.id===a.lead?.id&&t.kind==='meet'||o.id===a.provider?.id&&t.kind==='pilot'))
  const cancelled=a.actions.findLast(t=>t.status==='withdrawn'&&t.kind==='meet'&&t.org===o.id)
  const shared=role==='provider'&&!scenario&&o.id===a.provider?.id&&a.verdict==='hold'&&!a.pilot&&!a.impact&&a.bottleneck&&a.readiness
  const launch=()=>{
    if(existing)return show({type:'task',id:existing.id})
    if(shared)return show({type:'newTask',fields:taskDraft(b,a,'pilot',q)})
    const canMeet=!scenario&&role==='project'&&a.verdict==='meet'
    const title=canMeet?'与'+o.name+'核对选址条件':o.name+' · '+item.topic
    const note=(scenario?'先核实试算条件。'+scenarioWords(p,a)+'。':'')+item.question+' 请对方提供'+item.artifact+'。'+item.expect
    show({type:'newTask',fields:{type:'action',kind:canMeet?'meet':'verify',sid:o.sid,org:o.id,owner:b.owner,title,note,refs,due:plus(today(),1),inquiry:q.sid===o.sid?q.id:undefined}})
  }
  async function copy(){
    try{
      await navigator.clipboard.writeText((item.o.person?.split(' · ')[0]?item.who+'您好，':'您好，')+item.question)
      copyDone(true);materialSound.cue('sheet',1)
      window.setTimeout(()=>copyDone(false),1650)
    }catch{toast('请选中问句复制')}
  }
  const step=(d:number)=>{display(false);choose((selected+count+d)%count)}
  const call=()=>show(b.demo?{type:'call',org:o.id,inquiry:q.sid===o.sid?q.id:undefined,topic:item.question}:{type:'write',org:o.id})
  const prev=a.actions.findLast(t=>t.status==='done'&&t.org===o.id)
  const historic=cancelled??prev
  const proof=()=>{
    if(!refs.length)return go('files',o.id)
    const max=item.blocked&&a.rate?Math.floor(a.volume*100/a.rate):0
    show({type:'calculation',proof:{title:o.name+' · '+(max?'一期规模上限':item.topic),value:max?num(max)+' '+a.s.unit:item.state,
      expression:max?'可转 '+num(a.volume)+' '+a.s.unit+' ÷ '+num(a.rate)+'% ≈ '+num(a.volume*100/a.rate!,2)+' '+a.s.unit:item.why,
      note:max?'按现有订单和约谈门槛反推，向下取整。这是提问用的测算边界，项目方尚未同意分期。':item.expect,refs,assumed:scenario?scenarioWords(p,a):undefined}})
  }
  const opener=existing?'查看已有安排':shared?'发起'+a.s.service+'试单':item.blocked?'仅核对分期条件':scenario?'交办核实':'安排跟进'
  return <section className="paper visit-desk">
    <div className="visit-strip">
      <div className="row"><Mark size={20}/><span>{scenario?'试算下的联系顺序':'会谈准备'}</span><i/> <b>{item.topic}</b></div>
      {count>1&&<div className="visit-flip"><IconButton label="上一位联系人" onClick={()=>step(-1)}><ChevronLeft size={17}/></IconButton><span> {selected+1}　/　{count}</span><IconButton label="下一位联系人" onClick={()=>step(1)}><ChevronRight size={17}/></IconButton></div>}
    </div>
    <div className="visit-sheet" key={item.o.id}>
      <button className="contact-preview" aria-label={'查看'+o.name+'主体档案'} onClick={()=>go('files',o.id)}>
        <CardFace a={a} item={item}/>
        <span className="visit-file">主体档案 </span>
      </button>
      <div className="contact-reason">
        <p><Type>{item.why}</Type></p>
        {refs.length>0&&<button onClick={proof}>{item.blocked?'看试算':'查依据'}</button>}
      </div>
      <div className="opening">
        <MessageSquareText size={17}/>
        <div><b>先问这一句</b><p><Type>{item.question}</Type></p></div>
        <IconButton label="复制问句" onClick={copy}>{copied?<Check size={16}/>:<Copy size={15}/>}</IconButton>
      </div>
      <button className="expectation" aria-expanded={why} onClick={()=>display(!why)}>
        <FileCheck2 size={16}/><span>带回</span><b>{item.artifact}</b>
      </button>
      {why&&<p className="after-visit"><Type>{item.expect}</Type></p>}
      <div className="visit-footer">
        {historic&&!shared&&<button onClick={()=>show({type:'task',id:historic.id})}><Clock3 size={14}/>{cancelled?'原约谈已撤回':'上次行动'}</button>}
        {shared&&prev&&<button onClick={()=>show({type:'task',id:prev.id})}><Clock3 size={14}/>上次试排</button>}
        {role==='buyer'&&!scenario&&!existing?<><Button kind="border" onClick={launch}>交办核查</Button><CallButton org={o.id} inquiry={q.id} topic={item.question}/></>:
          <><Button kind="border" onClick={call} icon={b.demo?<Phone size={15}/>:<FileSearch2 size={16}/>}>{b.demo?'模拟回访':'补录记录'}</Button>
          <Button onClick={launch}>{opener}</Button></>}
      </div>
    </div>
  </section>
}

export function Index({list,selected,choose}:Props){
  if(!list.length)return null
  return <section className="paper visit-index">
    <div className="index-heading"><h3>建议联系顺序</h3><span>{list.length} 位</span></div>
    <div className="index-list scrollable">
      {list.map((item,i)=><button key={item.o.id} aria-pressed={i===selected} onClick={()=>choose(i)} className={'index-record '+(item.blocked?'postponed':'')}>
        <span className="strip-no">{String(i+1).padStart(2,'0')}</span>
        <div><b><Type>{item.o.name}</Type></b><small>{item.place}　·　{item.who}</small></div>
        <span className="queue-state">{item.state}</span>
      </button>)}
    </div>
  </section>
}

export function LeadIntro({a,visit}:{a:Assessment,visit:(id:string)=>void}){
  const item=outreach(a)[0]
  if(!item)return null
  return <button className="outreach-lead" onClick={()=>visit(item.o.id)}>
    <CardFace a={a} item={item} small/>
    <div className="lead-intro"><span>先联系　·　{item.topic}</span><b><Type>{item.question}</Type></b>
      <span className="lead-open">看联系顺序与依据</span>
    </div>
  </button>
}
