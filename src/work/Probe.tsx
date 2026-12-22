import {useEffect,useRef,useState} from 'react'
import {BookOpen,FileSearch2,Square,X} from 'lucide-react'
import {aligned,routeLine,series,observation} from '../../shared/flows.ts'
import {answerTag,askedSpace,askedMandate} from '../../shared/agent.ts'
import type {Hearing} from '../../shared/hearing.ts'
import type {Boot,SourceTool,Turn,Plan} from '../../shared/types.ts'
import {Type} from '../Type.tsx'
import {Button,IconButton} from '../ui.tsx'
import {useDesk} from '../store.tsx'
import {AgentName} from '../strategy/Literature.tsx'
import {materialSound} from '../sounds.tsx'
import {MapInlay} from '../strategy/Briefing.tsx'
import './probe.css'

type Reply={phase:'plan'|'tool'|'write'|'fallback'|'unknown'|'error'|'done',text?:string,tool?:SourceTool,selected?:Plan,boot?:Boot,inquiry?:string,turn?:string,failed?:boolean}
type Check={question:string,tools:SourceTool[],answer?:Turn,error?:string}
/** Use the same streamed decision API as a full consultation. A second
 * instruction cancels an unfinished one and always takes priority. */
export function useProbe(h:Hearing){
 const {b,update,go}=useDesk()
 const [check,change]=useState<Check>()
 const req=useRef<AbortController|undefined>(undefined)
 function stop(){
   req.current?.abort();req.current=undefined;change(undefined)
 }
 useEffect(()=>()=>{req.current?.abort()},[])
 async function ask(question:string){
   req.current?.abort()
   const current=new AbortController(),signal=current.signal
   req.current=current
   const inquiry=h.p.q.id
   const tools:SourceTool[]=[]
   const error=(message:string)=>{if(!signal.aborted)change({question,tools:[...tools],error:message})}
   change({question,tools:[]})
   try{
     const response=await fetch('/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},signal,body:JSON.stringify({book:b.id,rev:b.rev,inquiry,basis:'base',sid:h.p.a.s.id,question})})
     if(!response.ok||!response.body){error('资料已有变化，请刷新这项委托后再问。');return}
     const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
     let buffer=''
     for(;;){
       const {done,value}=await reader.read()
       if(signal.aborted)return
       buffer+=value??''
       const lines=buffer.split('\n');buffer=lines.pop()??''
       for(const line of lines){
         if(!line.trim())continue
         const item=JSON.parse(line) as Reply
         if(item.phase==='tool'&&item.tool){
           tools.push(item.tool)
           change({question,tools:[...tools]})
         }
         if(item.phase==='error'||item.phase==='unknown'){error(item.text||'需要补充项目条件。');return}
         if(item.phase!=='done'||!item.boot||!item.inquiry)continue
         update(item.boot)
         if(item.inquiry!==inquiry){go('cases',item.inquiry,item.turn);return}
         const answer=item.boot.book.inquiries.find(v=>v.id===inquiry)?.turns.find(v=>v.id===item.turn)
         if(!answer){error('未取到本次答复。');return}
         materialSound.cue('sheet')
         change({question,tools:[...tools],answer})
         req.current=undefined
         return
       }
       if(done)break
     }
     error('答复未完整返回，请再试一次。')
   }catch{error('连接中断。上一次研判和已核事实仍然保留。')}
 }
 return {check,stop,ask}
}
export function Probe({check,h,done,retry}:{check:Check,h:Hearing,done:()=>void,retry:()=>void}){
 const {b,go,show}=useDesk()
 const {question,answer,error,tools}=check
 const {p,file,purpose}=h
 const policy=askedMandate(question)?purpose.policy[0]:undefined
 const link=askedSpace(question)&&file?file.link:undefined
 const waiting=!answer&&!error
 const ids=answer?.refs??tools.flatMap(t=>t.refs)
 const refs=[...new Set(ids)].map(id=>b.facts.find(v=>v.id===id)).filter(Boolean)
 const primary=refs[0]
 const levels=answer?.model==='local'?'本地研判':answer?.model==='deepseek-v4-pro'?'DeepSeek Pro':'DeepSeek Flash'
 const title=waiting?(tools.length?'正在结合档案形成答复':'查阅本次委托'):error?'需要补充信息':levels
 const stale=answer&&answer.basedOn!==answerTag(b,answer.plan??p.q.plan)
 return <section className="inline-probe">
   <div className="note-top">
     <AgentName office="decision" detail={title} size={46}/>
     <IconButton label={waiting?'停止追问':'收起本次答复'} onClick={done}>{waiting?<Square size={15}/>:<X size={18}/>}</IconButton>
   </div>
   <h2><Type>{question}</Type></h2>
   {link?<button className="probe-flow" onClick={()=>show({type:'flowInfo',link})}>
       <MapInlay focus={link}/>
       <strong><Type>{routeLine(link)}</Type></strong>
       <div>{(link.scope==='xiaogan'?aligned(link):[{kind:link.kind,record:link}]).filter(t=>!!t.record).map(t=><span key={t.kind}>
         <Type>{series[t.kind].title}</Type><b><Type>{observation(t.record!)}</Type></b>
         <small><Type>{series[t.kind].unit}</Type></small>
       </span>)}</div>
   </button>:policy?<button className="probe-evidence" onClick={()=>show({type:'literature',id:policy.id})}><strong><BookOpen size={17}/><Type>{policy.title}</Type></strong><span><Type>{policy.quote}</Type></span></button>:
     primary?<button className="probe-evidence" onClick={()=>show({type:'evidence',id:primary!.id})}><strong><BookOpen size={17}/><Type>{primary.source}</Type></strong><span><Type>{primary.quote}</Type></span></button>:null}
   {waiting?<div className="probe-pending" role="status"><span/><span/><span/></div>:error?<p><Type>{error}</Type></p>:<div className="probe-body scrollable">
       {stale&&<p><Type>这次答复之后已有新记录。</Type></p>}
       {answer?.answer.split(/\n+/).filter(Boolean).map((v,i)=><p key={i}><Type>{v}</Type></p>)}
   </div>}
   <div className="next-actions">
     <Button onClick={done} kind={waiting?'border':'solid'}>{waiting?'停止并返回':p.row.estimated?'回到待核问题':'回到研判'}</Button>
     {answer&&<Button kind="link" icon={<FileSearch2 size={16}/>} onClick={()=>go('cases',p.q.id,answer.id)}>查看完整依据</Button>}
     {(error||stale)&&<Button kind="link" onClick={retry}>重新核对</Button>}
   </div>
 </section>
}
