import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Plus } from 'lucide-react'
import { starters,countyQuestion } from '../shared/questions.ts'
import { Type } from './Type.tsx'
import { Investigation } from './model/Investigation.tsx'
import type { Boot, Plan, SourceTool } from '../shared/types.ts'
import type { Panel } from './store.tsx'
import { useDesk } from './store.tsx'
import { Button, Badge, Field, IconButton, Mark, Sheet } from './ui.tsx'

type Reply={phase:'plan'|'tool'|'write'|'fallback'|'unknown'|'error'|'done',text?:string,tool?:SourceTool,selected?:Plan,boot?:Boot,inquiry?:string,turn?:string,failed?:boolean}
export function Consult({p}:{p:Extract<Panel,{type:'ask'}>}){
  const {b,boot,route,update,go,show,back,toast}=useDesk()
  const parent=b.inquiries.find(q=>q.id===p.inquiry)
  const [question,setQuestion]=useState(p.initial??'')
  const [sid,setSid]=useState(p.sid??parent?.sid??'')
  const [steps,setSteps]=useState<Reply[]>([])
  const [busy,setBusy]=useState(false)
  const [problem,setProblem]=useState<Reply>()
  const [local,setLocal]=useState(false)
  const request=useRef<AbortController|undefined>(undefined)
  const standard=b.sectors.find(x=>x.id===sid)??b.sectors[0]
  const samples=starters(b,parent?.sid??(sid||undefined),parent).map(x=>x.question)
  if(!parent&&!sid&&b.sectors.length>1)samples.push(countyQuestion)
  async function ask(text:string){
    if(!text.trim()||busy)return
    setQuestion(text.trim());setBusy(true);setProblem(undefined);setSteps([])
    const c=new AbortController()
    request.current=c
    try{
      const response=await fetch('/api/ask',{method:'POST',headers:{'Content-Type':'application/json'},signal:c.signal,body:JSON.stringify({book:b.id,rev:b.rev,inquiry:p.inquiry,basis:p.inquiry===route.id?route.part:undefined,sid:sid||undefined,question:text.trim(),local})})
      if(!response.ok||!response.body){
        const r=await response.json()
        setProblem({phase:'error',text:r.error??'未能读取档案，请重试'});return
      }
      const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
      let buffer=''
      for(;;){
        const {value,done}=await reader.read()
        if(c.signal.aborted)return
        buffer+=value??''
        const parts=buffer.split('\n')
        buffer=parts.pop()??''
        for(const raw of parts){
          if(!raw.trim())continue
          const item=JSON.parse(raw) as Reply
          if(item.phase==='done'&&item.boot&&item.inquiry){
            update(item.boot)
            go('cases',item.inquiry,item.turn)
            if(item.failed)toast('模型答复未采用，已按本地证据和工具生成意见')
            return
          }
          if(item.phase==='unknown'||item.phase==='error'){setProblem(item);return}
          setSteps(old=>[...old,item])
        }
        if(done)break
      }
      setProblem({phase:'error',text:'没有收到完整的研判结果，请重试。'})
    }catch{
      if(!c.signal.aborted)setProblem({phase:'error',text:'连接中断。可以切换到本地研判。'})
    }finally{if(!c.signal.aborted)setBusy(false)}
  }
  useEffect(()=>{
    if(p.auto&&p.initial&&!request.current)void ask(p.initial)
    return()=>request.current?.abort()
  },[])
  const mode=local||b.model==='local'||!boot.status.text?'本地研判':b.model==='deepseek-v4-pro'?'DeepSeek Pro':'DeepSeek Flash'
  const stop=()=>{request.current?.abort();setBusy(false);setSteps([])}
  const stage=steps.at(-1)
  return <Sheet title={busy?'正在研判':parent?'追问这项研判':'想弄清哪件事？'} sub={parent?.question??b.area} className="consult" footer={busy?<Button onClick={stop} kind="border">停止研判</Button>:<>
    {boot.status.text&&b.model!=='local'?<button className="model-toggle" onClick={()=>setLocal(!local)}>{mode}</button>:<span className="model-toggle">{mode}</span>}
    <Button kind="quiet" onClick={back}>取消</Button><Button disabled={!question.trim()} onClick={()=>ask(question)}>开始研判</Button></>}>
    {busy?<Investigation question={question} log={steps} sid={sid} parent={parent} mode={mode}/>: <div className="vstack">
      <div className="ask-area"><Mark size={26}/><textarea aria-label="研判问题" autoFocus rows={3} placeholder="说清项目、目标或约束条件…" maxLength={1800} value={question} onChange={e=>setQuestion(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing&&!e.shiftKey){e.preventDefault();void ask(question)}}}/></div>
      <div className="row consult-scope"><span>查阅范围</span><select aria-label="查阅范围" value={sid} onChange={e=>setSid(e.target.value)}><option value="">自动选择产业</option>{b.sectors.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
      {problem?<div className="problem"><b>{problem.phase==='unknown'?'还缺这个行业的材料':'未能完成研判'}</b><p>{problem.text}</p>
        {problem.phase==='unknown'&&<div className="row wrapline"><Button kind="border" size="sm" icon={<Plus size={14}/>} onClick={()=>show({type:'sector'})}>添加产业</Button><Button kind="link" size="sm" onClick={()=>show({type:'import',sid:standard.id})}>补充资料</Button></div>}
      </div>:<div className="suggest-list"><span className="muted">{parent?'接着问':'可以这样问'}</span>{samples.map(x=><button key={x} onClick={()=>ask(x)}><Type>{x}</Type><ArrowUp size={15}/></button>)}</div>}
    </div>}
  </Sheet>
}
