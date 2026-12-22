import { useEffect, useRef, useState } from 'react'
import { AlertCircle, ArrowLeft, Check, ChevronDown, FileText, Upload } from 'lucide-react'
import { assess } from '../shared/analysis.ts'
import { currentFacts, displayValue, expired, id, isText, label, metrics, num, pct, today, unit, validNumber } from '../shared/format.ts'
import { Type } from './Type.tsx'
import { Leaf, SourceMarks } from './memory/SourceLeaf.tsx'
import { makeDraft } from '../shared/extract.ts'
import type { Snippet } from '../shared/extract.ts'
import type { Book, Draft, Fact, Industry, Metric, ModelId, Organization, Origin, Trust } from '../shared/types.ts'
import type { Panel } from './store.tsx'
import { api, sayError, useDesk } from './store.tsx'
import { Badge, Button, Field, IconButton, Mark, Sheet } from './ui.tsx'

const origins:Origin[]=['走访','资料摘录','园区台账','项目记录','人工核对','补充记录','测算假设']
const availableMetrics=(o:Organization)=>{
  const byRole:Record<string,Metric[]>={
    '本地企业':['gross','open','bound','lead','goal','supply','demand','slots','batchHours','trialDays','trialCost','retrofitDays','progress','note'],
    '招商线索':['capacity','gate','needSpace','needPower','newDays','supply','progress','note'],
    '园区':['power','space','occupancy','operating','share','shareBefore','output','outputBefore','progress','note'],
    '产业部门':['outputBefore','output','shareBefore','share','operating','progress','note'],
    '服务机构':['slots','batchHours','trialDays','trialCost','retrofitDays','supply','lead','goal','progress','note'],
  }
  return byRole[o.kind]||metrics
}
const good=(d:Draft)=>d.scope.trim()&&d.source.trim()&&d.quote.trim()&&d.date&&d.date<=today()&&(isText(d.metric)?typeof d.value==='string'&&d.value.trim():typeof d.value==='number'&&validNumber(d.metric,d.value))&&Number.isInteger(d.days)&&d.days>=0&&d.days<=3650&&(!d.url||/^https?:\/\/[^\s]+\.[^\s]+/i.test(d.url))
function current(b:Book,org:string,m:Metric){return currentFacts(b.facts.filter(f=>f.org===org&&f.metric===m))}
function ValueField({d,s,patch,autoFocus=false}:{d:Draft,s:Industry,patch:(p:Partial<Draft>)=>void,autoFocus?:boolean}){
  return isText(d.metric)?<textarea autoFocus={autoFocus} rows={3} maxLength={2000} value={d.value} placeholder="用一句话记下事实" onChange={e=>patch({value:e.target.value})}/>:<input autoFocus={autoFocus} type="number" min={0} step="any" value={d.value} placeholder={'单位 · '+unit(d.metric,s)} onChange={e=>patch({value:e.target.value===''?'':+e.target.value})}/>
}
function Resolution({value,change}:{value:Draft['resolution'],change:(v:Draft['resolution'])=>void}){
  return <div className="choose-resolution">
    <label><input type="radio" checked={value==='replace'} onChange={()=>change('replace')}/>采用新值，旧值留档</label>
    <label><input type="radio" checked={value==='alongside'} onChange={()=>change('alongside')}/>保留不同说法，先核对</label>
  </div>
}
function MetricOptions({o,s,m}:{o:Organization,s:Industry,m:Metric}){
  const list=availableMetrics(o)
  return <>{[...list,...(list.includes(m)?[]:[m])].map(k=><option key={k} value={k}>{label(k,s)}{unit(k,s)?'（'+unit(k,s)+'）':''}</option>)}</>
}
function DraftTrust({d,change,amended}:{d:Draft,change:(v:Trust)=>void,amended?:boolean}){
  return <select aria-label="核实程度" disabled={d.origin==='测算假设'} value={d.trust} onChange={e=>change(e.target.value as Trust)}><option value="reported">一方陈述</option><option disabled={amended} value="verified">已核实 · 有佐证</option><option value="inferred">推测 · 仅供调查</option></select>
}
function Difference({b,items,sid}:{b:Book,items:Draft[],sid:string}){
  const a=assess(b,sid)
  if(!items.length||items.some(d=>!isText(d.metric)&&typeof d.value!=='number'))return null
  const next:Fact[]=items.map(d=>({...d,id:id(),sid,actor:b.owner,createdAt:new Date().toISOString(),replaces:d.resolution==='replace'&&d.trust!=='inferred'?current(b,d.org,d.metric).map(f=>f.id):[]}))
  const after=assess({...b,facts:[...b.facts,...next]},sid)
  const g=after.gaps.find(g=>['冲突','口径不符'].includes(g.type)&&g.refs.some(k=>next.some(f=>f.id===k)))
  if(g)return <div className="record-impact warn"><AlertCircle size={16}/><div><b>{g.type} · {g.why}</b><p>保留待核状态，暂不作为确定依据。</p></div></div>
  if(a.verdict===after.verdict&&a.load===after.load&&a.support===after.support&&a.slow.length===after.slow.length)return null
  return <div className="record-impact"><Mark size={20}/><div><b><Type>保存后 · {after.title}</Type></b>
    {a.load!==after.load&&<p><Type>订单覆盖率　{pct(a.load,a.rate)} → {pct(after.load,after.rate)}</Type></p>}
    {a.support!==after.support&&<p>{after.support}</p>}
    {a.slow.length!==after.slow.length&&<p><Type>{after.slow.length} 家企业的{a.s.process}周期超过预期</Type></p>}</div>
  </div>
}
function useRecord(){
  const {save,b,toast,show,clear,go}=useDesk()
  return async (items:Draft[],task?:string)=>{
    const next=await save({type:'record',items,task})
    if(!next)return
    const affected=next.inquiries.filter(q=>q.versions.length>(b.inquiries.find(x=>x.id===q.id)?.versions.length??0))
    const changed=affected.find(q=>q.versions.at(-1)?.verdict!==q.versions.at(-2)?.verdict)??affected[0]
    clear()
    if(changed){
      show({type:'change',inquiry:changed.id,prev:changed.versions.at(-2)?.id})
      if(affected.length>1)toast(affected.length+' 项关联研判已重算')
    }else{
      toast(items.length+' 条记录已入库')
      go('files',items[0].org)
    }
  }
}
export function Write({p}:{p:Extract<Panel,{type:'write'}>}){
  const {b,busy,back}=useDesk()
  const save=useRecord()
  const org=b.orgs.find(o=>o.id===p.org)??b.orgs.find(o=>o.sid===p.sid)??b.orgs[0]
  const prev=b.facts.find(f=>f.id===p.edit)
  const [d,setD]=useState<Draft>(()=>{
    if(p.draft)return p.draft
    const m=p.metric??'note'
    return {...makeDraft(b,org.id,m),value:prev?.value??'',scope:prev?.scope??makeDraft(b,org.id,m).scope,days:prev?.days??90,origin:prev?'人工核对':'走访',resolution:prev?'replace':isText(m)?'alongside':'replace'}
  })
  const patch=(p:Partial<Draft>)=>setD(old=>({...old,...p}))
  const o=b.orgs.find(o=>o.id===d.org)!
  const s=b.sectors.find(s=>s.id===o.sid)!
  const existing=current(b,o.id,d.metric)
  const text=isText(d.metric)
  const ready={...d,quote:d.quote.trim()||(text?String(d.value):''),url:d.url?.trim()||undefined}
  const enabling=!!good(ready)
  return <Sheet title={prev?'核实或更正':'补充一条记录'} sub={prev?o.name+' · '+label(prev.metric,s)+'　'+displayValue(prev,s).slice(0,95):b.name} footer={<><Button kind="quiet" onClick={back}>取消</Button>
    <Button loading={busy} disabled={!enabling} onClick={()=>save([ready],p.task)} icon={<Check size={16}/>}>{p.task?'保存并完成核查':'确认入库'}</Button></>}>
    <div className="grid-2 write-form">
      <Field name="记录主体"><select aria-label="记录主体" value={o.id} disabled={!!prev||!!p.task} onChange={e=>setD({...makeDraft(b,e.target.value,'note'),value:''})}>
        {b.sectors.map(s=><optgroup key={s.id} label={s.name}>{b.orgs.filter(o=>o.sid===s.id).map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</optgroup>)}
      </select></Field>
      <Field name="指标"><select aria-label="指标" value={d.metric} disabled={!!prev} onChange={e=>{
        const m=e.target.value as Metric
        const spec=makeDraft(b,o.id,m)
        patch({metric:m,value:'',days:spec.days,scope:spec.scope,resolution:spec.resolution})
      }}><MetricOptions o={o} s={s} m={d.metric}/></select></Field>
      <Field name={(prev?'核对后的值':'内容')+(unit(d.metric,s)?'（'+unit(d.metric,s)+'）':'')} wide>
        <ValueField d={d} patch={patch} s={s} autoFocus/>
      </Field>
      {existing.length>0&&d.trust!=='inferred'&&(!text||prev)&&<div className="wide existing">
        <span>当前记录　{existing.map(x=>displayValue(x,s).slice(0,65)).join(' / ')}</span>
        <Resolution value={d.resolution} change={v=>patch({resolution:v})}/>
      </div>}
      <Field name="采集方式"><select value={d.origin} onChange={e=>patch({origin:e.target.value as Origin,trust:e.target.value==='测算假设'?'inferred':'reported'})}>{origins.map(x=><option key={x}>{x}</option>)}</select></Field>
      <Field name="核实程度"><DraftTrust d={d} change={v=>patch({trust:v})}/></Field>
      <Field name="来源或联系人" wide><input value={d.source} maxLength={200} onChange={e=>patch({source:e.target.value})}/></Field>
      <Field name={prev?'更正依据或新原话':'原话或出处'+(text?'（可选）':'')} wide>
        <textarea rows={2} maxLength={3000} placeholder="这条信息来自哪里，为什么应当更新？" value={d.quote} onChange={e=>patch({quote:e.target.value})}/>
      </Field>
      <Field name="适用范围" wide><input value={d.scope} maxLength={180} onChange={e=>patch({scope:e.target.value})}/></Field>
      {d.origin==='资料摘录'&&<Field name="原始链接（可选）" wide><input type="url" value={d.url||''} placeholder="https://" onChange={e=>patch({url:e.target.value})}/></Field>}
      <Field name="信息日期"><input type="date" max={today()} value={d.date} onChange={e=>patch({date:e.target.value})}/></Field>
      <Field name="有效天数，0 为长期"><input type="number" min={0} max={3650} value={Number.isNaN(d.days)?'':d.days} onChange={e=>patch({days:e.target.value===''?NaN:+e.target.value})}/></Field>
      <Difference b={b} sid={o.sid} items={[ready]}/>
    </div>
  </Sheet>
}

type Candidate=Draft&{selected:boolean,snippet:Snippet}
const amended=(d:Candidate)=>d.value!==d.snippet.value
const corrected=(d:Candidate):Draft=>{
  const {selected,snippet,...rest}=d
  if(!amended(d))return rest
  return {...rest,correction:{prior:snippet.value,note:'整理原文时校订'},trust:d.trust==='inferred'?'inferred':'reported'}
}
export function ImportNotes({p}:{p:Extract<Panel,{type:'import'}>}){
  const {b,busy,boot,show,toast,back}=useDesk()
  const save=useRecord()
  const [org,setOrg]=useState(p.org??b.orgs.find(o=>o.sid===p.sid)?.id??b.orgs[0].id)
  const o=b.orgs.find(o=>o.id===org)!,s=b.sectors.find(s=>s.id===o.sid)!
  const [body,setBody]=useState(''),[date,setDate]=useState(today()),[from,setFrom]=useState(''),[url,setUrl]=useState('')
  const [origin,setOrigin]=useState<Origin>('走访')
  const [items,setItems]=useState<Candidate[]>([])
  const [edit,setEdit]=useState<number>(),[hover,setHover]=useState<number>()
  const list=useRef<HTMLDivElement>(null)
  const focus=hover??edit
  const openEntry=(i:number)=>{
    setEdit(edit===i?undefined:i);setHover(undefined)
    if(edit!==i)requestAnimationFrame(()=>{
      list.current?.children[i]?.scrollIntoView({behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth',block:'nearest'})
    })
  }
  const [model,setModel]=useState<ModelId>('local')
  const [local,setLocal]=useState(false),[working,setWorking]=useState(false)
  const request=useRef<AbortController|undefined>(undefined)
  useEffect(()=>()=>request.current?.abort(),[])
  const file=useRef<HTMLInputElement>(null)
  const source=from.trim()||o.name+' · '+origin
  const isCloud=!local&&b.model!=='local'&&boot.status.text
  const review=items.length>0
  const picked:Draft[]=items.filter(i=>i.selected).map(corrected)
  const valid=!!body.trim()&&!!date&&date<=today()&&(origin!=='资料摘录'||!url||/^https?:\/\/[^\s]+\.[^\s]+/i.test(url))
  async function run(){
    if(!valid||working)return
    setWorking(true)
    const c=request.current=new AbortController()
    try{
      const r=await api<{items:Snippet[],model:ModelId}>('extract',{book:b.id,rev:b.rev,org,body,call:false,local},c.signal)
      const drafts=r.items.map(n=>{
        const d=makeDraft(b,org,n.metric,n)
        const old=current(b,org,n.metric)
        const known=old.some(x=>!expired(x)&&x.trust!=='inferred'&&x.value===n.value)
        return {...d,date,source,url:origin==='资料摘录'?url.trim()||undefined:undefined,origin,trust:'reported' as const,selected:!known,snippet:n,resolution:old.length?'alongside' as const:d.resolution}
      })
      setItems(drafts);setEdit(undefined);setHover(undefined)
      setModel(r.model)
    }catch(e){if(!c.signal.aborted)toast(sayError(e),true)}finally{setWorking(false)}
  }
  const change=(i:number,data:Partial<Candidate>)=>setItems(old=>old.map((x,j)=>{
    if(i!==j)return x
    const next={...x,...data}
    if(amended(next)&&next.trust==='verified')next.trust='reported'
    return next
  }))
  async function read(file:File){
    if(file.size>500000){toast('请先摘取与单个主体相关的材料，控制在 500 KB 内。',true);return}
    const s=await file.text()
    if(s.length>12000){toast('每次可整理 12,000 字，请分段粘贴。',true);return}
    setBody(s);setFrom(file.name.slice(0,160));setOrigin('资料摘录')
  }
  const enabled=picked.length>0&&picked.every(good)
  return <Sheet className={'intake '+(review?'reading':'writing')} title={review?'核对摘录':'整理一份资料'} sub={review?(model==='local'?'本地提取':'DeepSeek 摘录')+' · '+o.name+' · '+date:b.name+'　/　'+s.name} width="large" footer={review?<><Button kind="quiet" onClick={()=>setItems([])} icon={<ArrowLeft size={16}/>}>返回原文</Button><span className="intake-foot-note">{picked.length?'只保存勾选内容，原文摘录随记录留档':items.every(f=>current(b,org,f.metric).some(e=>e.value===f.value))?'档案里已有这些值，勾选可补充来源':'勾选要保存的内容'}</span>
    <Button loading={busy} disabled={!enabled} onClick={()=>save(picked)} icon={<Check size={16}/>}>确认入库 {picked.length} 条</Button></>:<>
    {boot.status.text&&b.model!=='local'&&<button className="model-toggle" disabled={working} onClick={()=>setLocal(!local)}>{isCloud?'DeepSeek 摘录':'仅用本地提取'} <ChevronDown size={13}/></button>}
    <Button kind="quiet" onClick={back}>取消</Button><Button disabled={!valid||working} loading={working} onClick={run}>提取记录</Button></>}>
    <div className="intake-compare">
      <Leaf heading={o.name} origin={origin} source={from.trim()||s.name} date={date} review={review}>
        {review?<SourceMarks items={items} text={body} s={s} focus={focus} setHover={setHover} open={openEntry}/>
        :<textarea rows={6} aria-label="原文" className="leaf-note scrollable" value={body} maxLength={12000} disabled={working} placeholder="在这里粘贴走访笔记、公开资料或项目纪要。每次整理一家。" onChange={e=>setBody(e.target.value)}/>}
      </Leaf>
      {review?<div className="intake-picks">
        <header><b><Type>拟存入档案</Type></b><span>{items.some(x=>!x.selected)?'已选 '+picked.length+' / '+items.length:'共 '+items.length+' 条'}　·　点开可校订</span></header>
        <div className="candidates" ref={list}>
        {items.map((f,i)=>{
          const existing=current(b,f.org,f.metric)
          const old=existing.filter(x=>!expired(x)&&x.trust!=='inferred')
          const same=old.some(x=>x.value===f.value)
          const conflict=!isText(f.metric)&&old.some(x=>x.value!==f.value)&&f.trust!=='inferred'
          const name=label(f.metric,s)
          const invalid=!good(f)
          const flag=invalid?'待填写':amended(f)?'已校订':f.trust==='inferred'?'仅线索':conflict?f.resolution==='replace'?'采用新值':'待核对':same?'已有记录':f.trust==='verified'?'已核实':'一方陈述'
          const toggle=()=>openEntry(i)
          return <div key={i} className={'candidate'+(f.selected?'':' off')+(focus===i?' marked':'')+(edit===i?' folded':'')+(conflict||amended(f)||invalid?' needs':'')} onMouseEnter={()=>setHover(i)} onMouseLeave={()=>setHover(undefined)}>
            <label><input type="checkbox" checked={f.selected} onChange={e=>change(i,{selected:e.target.checked})}/><Type>{name}</Type></label>
            <button className="candidate-toggle" aria-label={'核对'+name} aria-expanded={edit===i} onClick={toggle} onFocus={()=>setHover(i)} onBlur={()=>setHover(undefined)}>
              <span className="intake-amount" title={displayValue(f,s)}>{typeof f.value==='number'?<><Type>{num(f.value,3)}</Type><small>{unit(f.metric,s)}</small></>:f.value||'—'}</span>
              <span className="intake-flag"><Type>{flag}</Type></span><ChevronDown size={15}/>
            </button>
            {edit===i&&<div className="candidate-body">
              <blockquote>{f.quote}</blockquote>
              {amended(f)&&<div className="edited-lead">初记 {displayValue(f.snippet,s)}。原文保留，校订值待佐证。</div>}
              <div className="grid-2">
                <Field name={'记录值'+(unit(f.metric,s)?'（'+unit(f.metric,s)+'）':'')}><ValueField d={f} s={s} patch={p=>change(i,{...p,selected:true})}/></Field>
                <Field name="核实程度"><DraftTrust d={f} amended={amended(f)} change={v=>change(i,{trust:v,selected:true})}/></Field>
                <Field name="适用范围" wide><input maxLength={180} value={f.scope} onChange={e=>change(i,{scope:e.target.value,selected:true})}/></Field>
                <Field name="信息日期"><input type="date" max={today()} value={f.date} onChange={e=>change(i,{date:e.target.value,selected:true})}/></Field>
                <Field name="有效天数，0 为长期"><input type="number" min={0} max={3650} value={Number.isNaN(f.days)?'':f.days} onChange={e=>change(i,{days:e.target.value===''?NaN:+e.target.value,selected:true})}/></Field>
              </div>
              {!!existing.length&&!isText(f.metric)&&f.trust!=='inferred'&&<div className="existing">
                <span>{existing.map(v=>displayValue(v,s)+' · '+v.source+(expired(v)?'（已过期）':'')).join(' / ')}</span>
                {same&&!conflict?<p>已有相同记录，勾选可再留一份佐证。</p>:<Resolution value={f.resolution} change={v=>change(i,{resolution:v,selected:true})}/>}
              </div>}
              <button className="finished-edit" onClick={toggle}><Check size={14}/>收起</button>
            </div>}
          </div>
        })}</div>
        <Difference b={b} items={picked} sid={s.id}/>
      </div>:<fieldset disabled={working} className="intake-fields grid-2">
        <Field name="资料属于" wide>
          <select value={org} onChange={e=>setOrg(e.target.value)}>{b.sectors.map(s=><optgroup key={s.id} label={s.name}>{b.orgs.filter(o=>o.sid===s.id).map(o=><option value={o.id} key={o.id}>{o.name}</option>)}</optgroup>)}</select>
        </Field>
        <Field name="采集方式"><select value={origin} onChange={e=>setOrigin(e.target.value as Origin)}>{origins.filter(o=>o!=='测算假设').map(x=><option key={x}>{x}</option>)}</select></Field>
        <Field name="资料日期"><input type="date" max={today()} value={date} onChange={e=>setDate(e.target.value)}/></Field>
        <Field name="出处或经办人" wide><input value={from} maxLength={180} placeholder={source} onChange={e=>setFrom(e.target.value)}/></Field>
        {origin==='资料摘录'&&<Field name="原始链接（可选）" wide><input type="url" value={url} maxLength={1500} placeholder="https://" onChange={e=>setUrl(e.target.value)}/></Field>}
        <div className="intake-tools">
          <input type="file" hidden style={{display:'none'}} ref={file} accept=".txt,.csv,.md" onChange={e=>{const f=e.target.files?.[0];if(f)void read(f);e.target.value=''}}/>
          <button onClick={()=>file.current?.click()}><Upload size={15}/> 读取文本文件</button>
          {b.demo&&o.id==='hechuan'&&<button onClick={()=>{setBody('去年外协总量为 2400 吨。明年客户已指定 1800 吨，可转回本地 600 吨。\n小批量打样现在平均要等 21 天，期望 7 天内交样。');setOrigin('走访');setFrom('采购部 · 走访纪要')}}><FileText size={15}/>填入演练笔记</button>}
        </div>
        <div className="wide intake-count"><span>{isCloud?'摘录时将主体和原文发至 DeepSeek，请用脱敏资料。':'本地识别数量、交期和承接条件。'}</span><span>{num(body.length)} / 12,000</span></div>
      </fieldset>}
    </div>
  </Sheet>
}
