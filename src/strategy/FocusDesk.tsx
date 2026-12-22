import {carry} from '../work/carry.ts'
import {useLayoutEffect,useMemo,useRef,useState} from 'react'
import {BookOpen,Check,ClipboardCheck,GitBranch,History,Layers} from 'lucide-react'
import {assess,diagnose,priority,type Assessment} from '../../shared/analysis.ts'
import {proposal,untested} from '../../shared/mandate.ts'
import {council} from '../../shared/council.ts'
import {goals,focusGoal,lastReview,filesFor,type Goal} from '../../shared/planning.ts'
import {preferredCase} from '../../shared/memory.ts'
import {num,mmdd,pct,unique,time} from '../../shared/format.ts'
import {useDesk} from '../store.tsx'
import {Type,Vignette} from '../Type.tsx'
import {Button,Mark,Empty} from '../ui.tsx'
import {AgentName,Folio} from './Literature.tsx'
import {Emblem} from './Emblems.tsx'
import {LocalLens} from './LocalLens.tsx'
import {materialSound} from '../sounds.tsx'
import {smallMotion} from '../model/Stock.tsx'
import {Tokens} from './Tokens.tsx'
import './focus-desk.css'

export function AgendaRail({selected,choose,ordered}:{selected:string,choose?:(sid:string)=>void,ordered:Assessment[]}){
 const {b,go}=useDesk()
 const rack=useRef<HTMLDivElement>(null)
 const previous=useRef(new Map<string,DOMRect>())
 const current=useMemo(()=>council(b),[b])
 useLayoutEffect(()=>{
   if(!rack.current)return
   const last=previous.current,newest=new Map<string,DOMRect>()
   for(const item of rack.current.querySelectorAll<HTMLElement>('[data-sid]')){
     const id=item.dataset.sid!,rect=item.getBoundingClientRect(),old=last.get(id)
     newest.set(id,rect)
     if(!old||smallMotion()||Math.abs(old.x-rect.x)<2)continue
     item.animate([{transform:'translate3d('+(old.x-rect.x)+'px,0,0)'},{transform:'translate3d(0,0,0)'}],{duration:650,easing:'cubic-bezier(.21,.70,.19,1)'})
   }
   previous.current=newest
 },[ordered])
 return <div className="agenda-rail" ref={rack}>{ordered.map((a,index)=>{
   const s=a.s.id,prior=current.was.indexOf(s),past=current.moved&&prior!==index
   const next=proposal(b,s)
   const d=priority(a)
   const data=a.impact?a.impact.met&&a.impact.quality?(a.purchase?.n!=null?'有采购回执':'转入跟踪'):'试单待查':a.pilot?'试单中':a.pending.length?'订单待核':a.blocked.length?'承接受阻':a.bottleneck?'多家延误':d.matching?'工艺待查':a.slow.length===1?'单家反馈':a.verdict==='meet'?'可跟进':'持续观察'
   return <button key={s} data-sid={s} onClick={()=>choose?choose(s):go('insight',s)} aria-pressed={s===selected} className="agenda-ticket">
     <Vignette s={a.s}/>
     <span className="agenda-item-head"><strong><Type>{String(index+1).padStart(2,'0')}</Type></strong><b><Type>{a.s.name}</Type></b>
       <em><Type>{past?'原第 '+(prior+1)+' 位':data}</Type></em>
     </span>
     <span className="agenda-item-action"><Type>{a.impact?data+' · '+(a.purchase?.status||'核验后续'):a.slow.length===1&&!a.blocked.length&&!a.pending.length?'再核一家企业的'+a.s.process+'用时':next.focus}</Type></span>
   </button>
 })}</div>
}
function EvidenceLine({a}:{a:Assessment}){
 const {b,show,go}=useDesk()
 const d=diagnose(a),row=untested(b,a.s.id)
 const actual=a.slow[0]
 const stop=a.blocked[0]
 const issued=a.pilot||a.impact
 const diff=d.diff!=null&&d.share.n!=null&&d.shareBefore.n!=null
 const sector=()=>go('insight',a.s.id,preferredCase(b,a.s.id)?.id)
 function evidence(title:string,value:string,expression:string,note:string,refs:string[]){
   if(!refs.length){sector();return}
   show({type:'calculation',proof:{title,value,expression,note,refs:unique(refs)}})
 }
 const items:Array<{name:string,figure:string,caption:string,run:()=>void,alt?:boolean}>=[]
 if(issued){
   const record=a.result?.outcome
   items.push({name:'原交付周期',figure:num(a.result?.baseline??a.waitAvg)+' 天',caption:'试单前',run:sector})
   if(a.pilot)items.push({name:'进行中',figure:num(a.pilot.participants?.length)+' 批',caption:'待核回执',run:sector})
   else if(record)items.push({name:'试单用时',figure:num(record.days)+' 天',caption:num(record.pass)+' 批验收通过',run:sector})
   items.push({name:'交付目标',figure:num(a.result?.target??a.target)+' 天',caption:'企业期望',run:sector})
 }else if(stop){
   items.push({name:'项目投产率',figure:pct(d.operating.n),caption:'观察线 '+pct(a.rules.operating),run:()=>evidence('项目投产率',pct(d.operating.n),'本地运营观察线 '+pct(a.rules.operating),'按园区项目记录核对，不能代替单个项目的投产计划。',d.operating.refs),alt:true})
   const u=stop.m==='power'?' kVA':' ㎡'
   const check=()=>evidence('可用条件',num(-stop.rest!)+u,'需求 '+num(stop.need)+' − 可用 '+num(stop.available.n)+' = '+num(-stop.rest!)+u,'扣除已预留部分后核对可调配余量。',stop.refs)
   items.push({name:'项目需要',figure:num(stop.need)+u,caption:a.lead?.name||'项目方',run:check})
   items.push({name:'尚缺',figure:num(-stop.rest!)+u,caption:a.park?.name||'园区',run:check,alt:true})
 }else if(a.goal==='skills'&&actual){
   const who=()=>show({type:'evidence',id:actual.refs[0]})
   items.push({name:a.s.process+'耗时',figure:num(actual.current)+' 天',caption:actual.org.name,run:who,alt:true})
   items.push({name:'企业期望',figure:num(actual.target)+' 天',caption:a.s.process+'周期',run:who})
   items.push({name:'可用机时',figure:a.slots.n==null?'待核':num(a.slots.n)+' 小时',caption:a.provider?.name||'查本地供方',run:()=>a.slots.refs.length?show({type:'evidence',id:a.slots.refs[0]}):sector()})
 }else{
   if(d.growth!=null)items.push({name:'产值变化',figure:(d.growth>0?'+':'')+pct(d.growth),caption:'从 '+num(d.before.n)+' 到 '+num(d.after.n)+' 亿元',run:()=>evidence('产业产值变动',pct(d.growth),num(d.before.n)+' 亿元变为 '+num(d.after.n)+' 亿元','规模变化要结合本地配套率观察。',[...d.before.refs,...d.after.refs])})
   if(diff)items.push({name:'本地配套率',figure:pct(d.share.n),caption:(d.diff!<0?'下降 ':d.diff!>0?'上升 ':'持平 ')+(d.diff===0?'':num(Math.abs(d.diff!))+' 个百分点'),alt:d.diff!<0,run:()=>evidence('本地配套率',pct(d.share.n),'上期 '+pct(d.shareBefore.n)+'，本期 '+pct(d.share.n),'园区企业抽样记录，分型另按县域统计计算。',[...d.shareBefore.refs,...d.share.refs])})
   if(a.slow.length)items.push({name:'等'+a.s.process+'超期',figure:a.slow.length+' 家',alt:true,caption:'平均 '+num(a.waitAvg)+' 天',run:sector})
   if(items.length<3&&a.load!=null)items.push({name:'订单覆盖率',figure:pct(a.load,a.rate),caption:'约谈线 '+pct(a.rate),run:()=>evidence('订单覆盖率',pct(a.load,a.rate),num(a.volume)+' ÷ '+num(a.cap),'以年度可转量对比项目年产能。',a.relevant)})
 }
 return !!items.length?<div className="brief-values">{items.map(x=><button className={x.alt?'alert':''} onClick={x.run} key={x.name}>
   <span><Type>{x.name}</Type></span><b><Type>{x.figure}</Type></b><small><Type>{x.caption}</Type></small>
 </button>)}</div>:<p><Type>{d.sub}</Type></p>
}
export function FocusDesk(){
 const {b,go,show,busy,save}=useDesk()
 const active=focusGoal(b)
 const queue=useMemo(()=>council(b),[b])
 const order=useMemo(()=>queue.rows.map(x=>x.a),[queue])
 const [highlight,select]=useState('')
 const a=order.find(v=>v.s.id===highlight)??order[0]
 const s=a.s
 const copy=proposal(b,s.id)
 const d=diagnose(a)
 const record=preferredCase(b,s.id)
 const issued=b.assignments?.findLast(x=>x.sid===s.id&&x.target===b.targets?.at(-1)?.id)
 const same=!!issued&&issued.title===copy.title&&issued.version===record?.versions.at(-1)?.id&&issued.docs.join()===copy.docs.join()&&issued.guard===copy.guard&&issued.reason===copy.reason
 const first=queue.order[0]===s.id
 const has=filesFor(b)
 const [doc,pick]=useState('')
 const sheet=has.find(p=>p.id===doc)??copy.policy[0]??has[0]
 const flip=async(g:Goal)=>{
   if(active===g||busy)return
   const changed=await save({type:'target',goal:g})
   if(changed){materialSound.cue('latch');select('');pick('')}
 }
 async function send(){
   if(busy)return
   if(same&&record)return carry('assign',()=>go('cases',record.id,'base','assignment'))
   const prior=record&&b.assignments?.findLast(w=>w.inquiry===record.id&&w.version===record.versions.at(-1)?.id)
   const fresh=await save({type:'issue',sid:s.id,question:prior?.questionFromUser})
   if(!fresh)return
   const task=fresh.assignments!.at(-1)!
   materialSound.cue('stamp')
   carry('assign',()=>go('cases',task.inquiry,'base','assignment'))
 }
 const inspect=()=>go('insight',s.id,record?.id)
 const cta=a.impact||a.pilot?'查看试单与采购':same?'继续招商研判':'交给招商决策'
 const callBack=!!a.impact||!!a.pilot
 return <div className="wrap page focus-desk enter">
   <header className="focus-head">
     <div className="focus-name"><h1><Type>产业研判</Type></h1><button onClick={()=>go('journal')} aria-label="历次任务"><History size={21}/></button></div>
     <div className="focus-goals">
       <span><Type>本期目标</Type></span>
       <div role="group" aria-label="本期发展目标">
        {(Object.keys(goals) as Goal[]).map(g=><button key={g} aria-pressed={active===g} disabled={busy} onClick={()=>flip(g)}><Type>{goals[g].label}</Type></button>)}
       </div>
     </div>
   </header>
   <section className="mandate-board">
     <div className="focus-files">
       <Folio doc={sheet} open={()=>show({type:'literature',id:sheet?.id})}/>
       <div className="focus-index">{(copy.policy.length?copy.policy:has).slice(0,3).map((p,i)=><button key={p.id} aria-pressed={sheet?.id===p.id} onClick={()=>{
         if(p.id===sheet?.id)show({type:'literature',id:p.id})
         else{materialSound.cue('sheet',i);pick(p.id)}
       }}><Type>{p.short}</Type>{lastReview(b,p.id)?.used&&<Check size={15}/>}</button>)}</div>
     </div>
     <article className="focus-proposal" key={a.s.id+active}>
       <div className="focus-role">
         <AgentName office="strategy" detail={(first?'优先任务':'备选任务')+' · '+s.name} size={49}/>
         <button className="focus-theory" onClick={()=>show({type:'plan',sid:s.id})}><GitBranch size={17}/><Type>{b.area} · {a.study.kind}{a.study.kind==='待定'?'':'初判'}</Type></button>
       </div>
       <h2><Type>{copy.title}</Type></h2>
       <p className="focus-insight"><Type>{a.goal==='supply'&&d.growth!=null&&d.growth>0&&d.diff!=null&&d.diff<0&&a.pending.length&&a.slow.length?(a.study.kind==='依附型'?'初判提示先查本地配套。':'')+'产值在涨，本地配套率却在降，订单为什么留不住？':copy.reason}</Type></p>
       <EvidenceLine a={a}/>
       <div className="focus-guard">
         <button onClick={()=>show({type:'literature',id:sheet?.id})}><BookOpen size={19}/><Type>{copy.guard}</Type></button>
       </div>
       <div className="focus-footer">
         <Button className="assign-now" disabled={busy} onClick={callBack?inspect:send} icon={callBack?<ClipboardCheck size={21}/>:<Emblem office="decision" size={34}/>}>{cta}</Button>
         {!callBack&&<Button kind="link" onClick={inspect}>看企业反馈</Button>}
         {callBack&&record&&<Button kind="link" onClick={()=>go('cases',record.id)}>回到项目</Button>}
       </div>
     </article>
   </section>
   <div className="section-title desk-title">
      <h2><Type>{queue.moved?'最新任务顺序':'本期任务'}</Type></h2>
      {queue.moved&&<p><Type>{queue.moveNote}</Type></p>}
      <button className="push" onClick={()=>show({type:'ask',initial:'按本期目标，全县下一阶段先办什么？',auto:true})}><Layers size={18}/><Type>全县会商</Type></button>
   </div>
   <AgendaRail selected={s.id} ordered={order} choose={id=>{materialSound.cue('choose');select(id)}}/>
   <LocalLens a={a}/>
 </div>
}
