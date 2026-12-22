import { useEffect,useLayoutEffect,useRef,useState } from 'react'
import { PanelsTopLeft, ArrowUp, AtSign, Check, ChevronDown, FileText, LoaderCircle, Mic, Paperclip, Square, UsersRound, X } from 'lucide-react'
import { agents } from '../../shared/meeting.ts'
import { readAttachment, allowed } from '../commission/attachment.ts'
import { useDesk } from './desk.ts'
import { Badge, people } from './Identity.tsx'
import { Prose } from '../Type.tsx'
import { current, running } from './types.ts'
import type { Document, Seat } from './types.ts'
type Results = {resultIndex:number,results:ArrayLike<{isFinal:boolean,0:{transcript:string}}>}
interface Recognizer {lang:string,continuous:boolean,interimResults:boolean, start:()=>void,stop:()=>void,abort:()=>void,onerror:(e:{error:string})=>void,onend:()=>void,onresult:(e:Results)=>void}
export function Composer({home=false}:{home?:boolean}){
 const [desk,s]=useDesk()
 const currentThread=home?undefined:current(s)
 const engaged=running(currentThread)
 const [text,setText]=useState('')
 const [voice,setVoice]=useState(false)
 const [reading,setReading]=useState(false)
 const [drag,setDrag]=useState(false)
 const [seat,setSeat]=useState<Seat>(home?'联合会商':s.seat)
 const [docs,setDocs]=useState<Document[]>([])
 const [menu,setMenu]=useState(false)
 const area=useRef<HTMLTextAreaElement>(null)
 const input=useRef<HTMLInputElement>(null)
 const root=useRef<HTMLDivElement>(null)
 const rec=useRef<Recognizer|undefined>(undefined)
 const q=area.current
 function focus(){requestAnimationFrame(()=>area.current?.focus({preventScroll:true}))}
 useEffect(()=>()=>{
   const r=rec.current
   if(r){r.onresult=()=>{};r.onend=()=>{};r.onerror=()=>{};r.abort()}
 },[])
 useEffect(()=>{
    if(home)return
    setSeat(s.seat)
    const attachments=s.seedDocs
    if(attachments?.length&&desk.state().seedDocs===attachments){
      if(docs.length+attachments.length>5){
        desk.toast('对话一次可附 5 份材料，请减少文件后重新添加')
        desk.set({seedDocs:undefined,seedText:undefined})
        return
      }
      setDocs(prev=>[...prev,...attachments])
    }
    if(s.seedText){
      const seed=s.seedText
      setText(prev=>{
        if(!prev.trim()||prev.endsWith(seed))return prev.endsWith(seed)?prev:seed
        if(seed.startsWith('@')){
          const draft=prev.replace(/^@.{2}\s*/,'')
          return seed+((draft&&seed.trim().length>3)?'\n':'')+draft
        }
        return prev.trimEnd()+'\n'+seed
      })
      desk.set({seedText:undefined,seedDocs:undefined})
      focus()
    }
 },[s.seat,s.seedText,s.seedDocs,home])
 useLayoutEffect(()=>{
   if(!area.current)return
   const el=area.current
   el.style.height='0px'
   el.style.height=Math.min(el.scrollHeight,home?125:168)+'px'
 },[text,home])
 useEffect(()=>{
   if(!menu)return
   const close=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setMenu(false)}
   document.addEventListener('pointerdown',close)
   return()=>document.removeEventListener('pointerdown',close)
 },[menu])
 function choose(value:Seat){
   if(home||!currentThread){
     setSeat(value)
     if(!home)desk.set({seat:value})
     setText(prev=>prev.replace(/[@＠]$/,''))
   }else if(value!=='联合会商'){
     setText(prev=>'@'+value+' '+prev.replace(/[@＠]$/,'').replace(/^[@＠].{2}\s*/,''))
   }else setText(prev=>prev.replace(/^[@＠].{2}\s*/,'').replace(/[@＠]$/,''))
   setMenu(false);focus()
 }
 function dictate(){
    if(voice){rec.current?.stop();setVoice(false);return}
    const w=window as unknown as {SpeechRecognition?:new()=>Recognizer,webkitSpeechRecognition?:new()=>Recognizer}
    const Speech=w.SpeechRecognition??w.webkitSpeechRecognition
    if(!Speech){desk.toast('此浏览器未启用语音识别，可使用系统听写或键盘输入');focus();return}
    const r=rec.current=new Speech()
    const original=text
    r.lang='zh-CN';r.continuous=false;r.interimResults=true
    r.onresult=ev=>{setText(original+Array.from(ev.results).map(v=>v[0].transcript).join(''))}
    r.onend=()=>{setVoice(false);focus()}
    r.onerror=e=>{setVoice(false);if(e.error!=='aborted')desk.toast(e.error==='not-allowed'?'浏览器未允许麦克风访问':'未能识别语音，可重试或直接输入')}
    try{r.start();setVoice(true)}catch{desk.toast('语音输入暂不可用')}
 }
 async function attach(files:FileList|null){
   if(!files?.length)return
   if(files.length+docs.length>5){desk.toast('一次可放入 5 份材料');return}
   setReading(true)
   try{
     const items=await Promise.all(Array.from(files).map(readAttachment))
     setDocs(v=>[...v,...items]);focus()
   }catch(e){desk.toast(e instanceof Error?e.message:'附件读取失败')}
   finally{setReading(false);if(input.current)input.current.value=''}
 }
 function submit(){
    if(reading)return
    if(!text.trim()&&!docs.length){
      if(engaged)desk.stop()
      else focus()
      return
    }
    if(voice){rec.current?.stop();setVoice(false)}
    const mentioned=agents.find(n=>text.includes('@'+n)||text.includes('＠'+n))
    if(/sk-[\w.-]{12,}|api\s*[-_]?key\s*[=:：]|AccessKeySecret|-----BEGIN .*PRIVATE KEY/i.test(text)){desk.toast('发出前请移除密钥');return}
    void desk.send({text,docs,seat:mentioned&&currentThread?mentioned:currentThread?.seat??seat})
    setText('');setDocs([]);setMenu(false);if(!home)focus()
 }
 const stop=engaged&&!text.trim()&&!docs.length
 const placeholder=home?'有什么产业发展问题，交给梦泽一起研究…':engaged?'有新情况？直接插话，随时调整任务…':seat==='联合会商'?currentThread?'补充依据、调整议题，或用 @ 指派…':'提出一个议题，或拖入手边的材料…':'向'+seat+'提问，或拖入资料…'
 return <div className={'mz-composer'+(home?' mz-front':'')+(drag?' dragging':'')} ref={root}
  onDragOver={e=>{e.preventDefault();setDrag(true)}}
  onDragLeave={e=>{if(!root.current?.contains(e.relatedTarget as Node))setDrag(false)}}
  onDrop={e=>{e.preventDefault();setDrag(false);void attach(e.dataTransfer.files)}}>
  {docs.length>0&&<div className="mz-docs">{docs.map((doc,i)=><span key={i}><FileText size={17}/>{doc.name}<button type="button" aria-label={'移除 '+doc.name} onClick={()=>setDocs(v=>v.filter((_,idx)=>idx!==i))}><X size={14}/></button></span>)}</div>}
  <textarea ref={area} rows={1} value={text} maxLength={4100} aria-label="输入工作任务"
    placeholder={drag?'松开即可读取资料':voice?'正在聆听…':placeholder}
    onChange={e=>{const v=e.target.value;setText(v);setMenu(/[@＠]$/.test(v));if(!home&&engaged&&v.trim())desk.pause()}}
    onKeyDown={e=>{
      if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing&&e.keyCode!==229){e.preventDefault();submit()}
      if(e.key==='Escape'&&menu){e.stopPropagation();setMenu(false)}
    }}
    onPaste={e=>{if(e.clipboardData.files.length){e.preventDefault();void attach(e.clipboardData.files)}}}/>
  <div className="mz-composebar">
   <button type="button" className="mz-selector" aria-label={home?'选择承接智能体':'指定智能体'} aria-expanded={menu} onClick={()=>setMenu(v=>!v)}>
     {home||!currentThread?seat==='联合会商'?<UsersRound size={18}/>:<Badge who={seat} size={24}/>:<AtSign size={17}/>}
     <span><Prose>{home||!currentThread?seat:'指派'}</Prose></span><ChevronDown size={14}/>
   </button>
   <i className="mz-divider"/>
   <button type="button" className="mk-pick" aria-label="打开研判工具" title="研判工具" onClick={()=>{desk.pause();desk.set({catalog:currentThread?.turns.flatMap(m=>m.tools??[]).at(-1)?.type??(seat==='衡策'?'订单测算':seat==='知微'?'地方档案':'共生研判')})}}><PanelsTopLeft size={19}/><span>工具</span></button>
   <input type="file" hidden multiple ref={input} accept={allowed} onChange={e=>void attach(e.target.files)}/>
   <button type="button" aria-label="添加附件" title="添加 DOCX、TXT、CSV、MD 纪要" onClick={()=>input.current?.click()} className="mz-ibtn">
     {reading?<LoaderCircle className="mz-spin" size={20}/>:<Paperclip size={20}/>}</button>
   <button type="button" aria-label={voice?'结束听写':'语音输入'} title="语音输入" className={'mz-ibtn'+(voice?' listening':'')} onClick={dictate}><Mic size={20}/></button>
   {voice&&<span className="mz-listening">正在聆听</span>}
   <span style={{flex:1}}/>
   {engaged&&!stop&&<button type="button" onClick={()=>desk.stop()} className="mz-end">停止</button>}
   <button type="button" aria-label={stop?'停止生成':engaged?'插话':'发送'} title={stop?'停止生成':engaged?'发送并调整当前任务':'Enter 发送 · Shift + Enter 换行'} onClick={submit} className="mz-send" disabled={reading}>
     {stop?<Square size={16} fill="currentColor"/>:<ArrowUp size={24} strokeWidth={2.2}/>}
   </button>
  </div>
  {menu&&<div className={'mz-menu mz-at-menu'+(q&&q.getBoundingClientRect().top<272?' below':'')}>
   {(['联合会商',...agents] as Seat[]).map(n=><button key={n} onClick={()=>choose(n)}><Badge who={n} size={29}/><b><Prose>{n}</Prose></b>
    <small><Prose>{n==='联合会商'?'按需协作':people[n].short}</Prose></small>{seat===n&&<Check size={16}/>}</button>)}
  </div>}
 </div>
}

