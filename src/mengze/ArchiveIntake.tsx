import { useRef,useState } from 'react'
import { ClipboardPenLine, Upload, X } from 'lucide-react'
import { allowed,readAttachment } from '../commission/attachment.ts'
import { useDesk } from './desk.ts'
import type { Document } from './types.ts'
import { Portrait } from './Identity.tsx'

// Intake only prepares an editable message. Nothing is sent or archived here.
export function ArchiveIntake({name,sid}:{name:string,sid:string}){
 const [desk]=useDesk()
 const file=useRef<HTMLInputElement>(null)
 const zone=useRef<HTMLElement>(null)
 const [writing,write]=useState(false)
 const [pending,run]=useState(false)
 const [raw,edit]=useState('')
 const [error,warn]=useState('')
 const [hover,highlight]=useState(false)
 async function stage(files:File[]){
   if(!files.length||pending)return
   if(files.length>5){warn('一次最多选择 5 份材料');return}
   const start=desk.state()
   run(true);warn('')
   try{
     const docs:Document[]=await Promise.all(files.map(readAttachment))
     if(!zone.current||start.thread!==desk.state().thread||start.view!==desk.state().view)return
     desk.prepareEvidence(sid,name,docs)
   }catch(e){warn(e instanceof Error?e.message:'无法读取材料')}
   finally{run(false);if(file.current)file.current.value=''}
 }
 return <section className={'mk-intake'+(hover?' entered':'')} ref={zone}
    onDragOver={e=>{e.preventDefault();if(!writing)highlight(true)}}
    onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))highlight(false)}}
    onDrop={e=>{e.preventDefault();highlight(false);if(!writing)void stage([...e.dataTransfer.files])}}>
    {writing?<div className="mk-note">
      <header><b>{name} · 走访纪要</b><button aria-label="收起纪要" className="mz-ibtn" onClick={()=>{write(false);warn('')}}><X size={19}/></button></header>
      <textarea maxLength={2150} autoFocus aria-label="粘贴纪要" value={raw} onChange={e=>edit(e.target.value)} placeholder="粘贴企业原话，保留日期和统计周期…"/>
      <footer><span>{raw.length} / 2,150</span><button className="mz-primary" disabled={!raw.trim()||pending} onClick={()=>void stage([new File([raw.trim()],name+'走访纪要.txt',{type:'text/plain'})])}>带入对话</button></footer>
    </div>:<>
     <Portrait who="知微"/>
     <div className="mk-intake-label"><b>{pending?'读取中…':hover?'松开添加材料':'交给知微核对'}</b><span>DOCX · TXT · CSV · MD</span></div>
     <div className="mk-intake-actions">
       <input type="file" hidden accept={allowed} aria-label="选择走访文件" multiple ref={file} onChange={e=>void stage(Array.from(e.target.files??[]))}/>
       <button className="mz-primary" disabled={pending} onClick={()=>file.current?.click()}><Upload size={19}/>选择文件</button>
       <button className="mz-secondary" disabled={pending} onClick={()=>{write(true);warn('')}}><ClipboardPenLine size={19}/>{raw?'继续编辑':'粘贴纪要'}</button>
     </div>
    </>}
    {error&&<p role="alert">{error}</p>}
 </section>
}
