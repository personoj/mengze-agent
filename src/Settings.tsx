import { useState } from 'react'
import { Check, ChevronDown, Database, History, Map, PencilLine, Plus, RotateCcw, SlidersHorizontal } from 'lucide-react'
import { defaultRules, presets } from '../shared/catalog.ts'
import { id, mmdd, time, today } from '../shared/format.ts'
import type { Industry, ModelId, Organization, OrgKind, Rules } from '../shared/types.ts'
import { useDesk } from './store.tsx'
import { kinds } from './Files.tsx'
import { Badge, Button, Dot, Field, IconButton, Sheet } from './ui.tsx'
import {ArchiveCover} from './memory/ArchiveCover.tsx'
import {Type,Vignette} from './Type.tsx'
import './settings.css'

const blanks:Industry={id:'',name:'',line:'',unit:'吨',process:'交付',service:'协同交付',solution:'产线改造',mode:'confirmed',about:'',aliases:[]}
const validSector=(s:Industry)=>[s.name,s.line,s.service,s.unit,s.process,s.solution].every(v=>v.trim())&&Object.entries(s.rules??defaultRules).every(([k,v])=>Number.isFinite(v)&&v>=0&&v<=100&&(k!=='common'||v>=2&&v<=30&&Number.isInteger(v))&&(k!=='samples'||v>=1&&Number.isInteger(v)))
const unlink=(s:Industry)=>{const {id,...rest}=s;return rest}
const ruleNames:Record<keyof Rules,string>={occupancy:'厂房低使用率界线（%）',operating:'投产率界线（%）',localShare:'本地配套率界线（%）',common:'共性问题最少企业数',samples:'扩围最少验收批次'}
function SectorFields({s,set,existing=false,locked=false}:{s:Industry,set:(s:Industry)=>void,existing?:boolean,locked?:boolean}){
  const patch=(p:Partial<Industry>)=>set({...s,...p})
  const rules=s.rules??defaultRules
  return <div className="vstack">
    {!existing&&<div className="sector-choices">{presets.map(x=><button aria-label={x.name} aria-pressed={s.id===x.id} key={x.id} onClick={()=>set({...x})}>
      <Vignette s={x}/><b><Type>{x.name}</Type></b><small><Type>{x.process} · {x.unit}</Type></small></button>)}
      <button aria-label="自定义" aria-pressed={!s.id} onClick={()=>set({...blanks})}>{s.id||!s.name?<span className="bespoke"><PencilLine size={22}/></span>:<Vignette s={s}/>}<b><Type>自定义</Type></b><small><Type>{!s.id&&s.name?s.name.slice(0,7):'其他产业'}</Type></small></button>
    </div>}
    <div className="grid-2">
      <Field name="产业名称"><input value={s.name} onChange={e=>patch({name:e.target.value})} maxLength={36} placeholder="如，纺织服装"/></Field>
      <Field name="拟招产线或项目"><input value={s.line} onChange={e=>patch({line:e.target.value})} maxLength={36} placeholder="如，智能裁剪中心"/></Field>
      <Field name="统一产能单位"><input value={s.unit} maxLength={12} disabled={locked} onChange={e=>patch({unit:e.target.value})}/></Field>
      <Field name="需要跟踪的环节"><input value={s.process} maxLength={20} onChange={e=>patch({process:e.target.value})}/></Field>
      <Field name="本地技改路径"><input value={s.solution} maxLength={40} onChange={e=>patch({solution:e.target.value})}/></Field>
      <Field name="共享服务路径"><input value={s.service} maxLength={40} onChange={e=>patch({service:e.target.value})}/></Field>
      <Field name="相关词（用逗号分开）" wide><input value={s.aliases.join('，')} onChange={e=>patch({aliases:e.target.value.split(/[,，、]/).slice(0,30).map(x=>x.slice(0,24))})} placeholder="例如，面料、成衣、辅料"/></Field>
      <Field name="未核清转单量时" wide><select value={s.mode} onChange={e=>patch({mode:e.target.value as Industry['mode']})}><option value="upper">按外协上限暂估，标记为待核</option><option value="confirmed">仅计明确可转量，其他先补证</option></select></Field>
    </div>
    <details className="rules"><summary><SlidersHorizontal size={16}/> 调整产业与园区研判门槛 <ChevronDown size={15}/></summary>
      <div className="grid-2">
        {(Object.keys(rules) as Array<keyof Rules>).map(k=><Field key={k} name={ruleNames[k]}><input type="number" value={Number.isFinite(rules[k])?rules[k]:''} min={k==='common'?2:k==='samples'?1:0} max={k==='common'?30:100} onChange={e=>patch({rules:{...rules,[k]:e.target.valueAsNumber}})}/></Field>)}
      </div>
      <p>这些工作参数决定调查顺序。项目方的约谈门槛在对应项目的证据中维护。</p>
      <button onClick={()=>patch({rules:{...defaultRules}})}><RotateCcw size={14}/>采用初始参数</button>
    </details>
    <Field name="口径说明（可选）"><textarea rows={2} value={s.about} maxLength={300} onChange={e=>patch({about:e.target.value})}/></Field>
  </div>
}
const cleanSector=(s:Industry)=>unlink({...s,aliases:s.aliases.map(v=>v.trim()).filter(Boolean)})
export function SectorForm({sid}:{sid?:string}){
  const {save,busy,b,back,toast,go}=useDesk()
  const [s,set]=useState<Industry>(()=>b.sectors.find(s=>s.id===sid)??{...blanks})
  const submit=async()=>{
    if(!validSector(s))return
    const next=await save({type:'industry',sid,sector:cleanSector(s)})
    if(!next)return
    if(sid)back()
    else go('insight',next.sectors.at(-1)!.id)
    toast(sid?'按新口径更新研判':'已添加产业，下一步可补充地方档案')
  }
  const dup=b.sectors.some(x=>x.id!==sid&&x.name===s.name.trim())
  return <Sheet title={sid?'产业与计算口径':'添加产业'} sub={b.name} footer={<><Button kind="quiet" onClick={back}>取消</Button><Button loading={busy} disabled={!validSector(s)||dup} onClick={submit}>{dup?'该产业已存在':sid?'保存并重算':'添加产业'}</Button></>}>
    <SectorFields s={s} set={set} existing={!!sid} locked={b.facts.some(f=>f.sid===sid)}/>
  </Sheet>
}
export function OrgForm({sid,oid}:{sid:string,oid?:string}){
  const {b,busy,go,save,back,toast}=useDesk()
  const [o,set]=useState<Organization>(()=>b.orgs.find(o=>o.id===oid)??{id:'',sid,name:'',kind:'本地企业',person:'',place:b.area,about:''})
  const patch=(p:Partial<Organization>)=>set(old=>({...old,...p}))
  async function submit(){
    const {id,...org}=o
    const next=await save({type:'org',org,oid})
    if(!next)return
    go('files',oid??next.orgs.at(-1)!.id);toast(oid?'主体资料已更新':'已建档，可以补充第一条记录')
  }
  return <Sheet title={oid?'编辑主体资料':'新建主体档案'} sub={b.name} footer={<><Button kind="quiet" onClick={back}>取消</Button><Button loading={busy} onClick={submit} disabled={!o.name.trim()}><Check size={16}/>{oid?'保存修改':'建立档案'}</Button></>}>
    <div className="grid-2">
      <Field name="所属产业"><select value={o.sid} disabled={!!oid} onChange={e=>patch({sid:e.target.value,kind:'本地企业'})}>{b.sectors.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
      <Field name="角色"><select value={o.kind} disabled={!!oid} onChange={e=>patch({kind:e.target.value as OrgKind})}>{kinds.map(k=><option key={k} disabled={['园区','产业部门'].includes(k)&&b.orgs.some(x=>x.kind===k&&x.sid===o.sid&&x.id!==o.id)}>{k}</option>)}</select></Field>
      <Field name="主体名称" wide><input autoFocus maxLength={68} placeholder="企业、机构或园区全称" value={o.name} onChange={e=>patch({name:e.target.value})}/></Field>
      <Field name="所在地区"><input maxLength={60} value={o.place} onChange={e=>patch({place:e.target.value})}/></Field>
      <Field name="对接人及分工"><input maxLength={70} value={o.person} placeholder="例，王经理 · 采购" onChange={e=>patch({person:e.target.value})}/></Field>
      <Field name="业务与合作方向（可选）" wide><textarea maxLength={400} value={o.about} placeholder="主营业务、关键工序或合作意愿…" onChange={e=>patch({about:e.target.value})}/></Field>
    </div>
  </Sheet>
}

export {Archive as Books} from './memory/Archive.tsx'
export function CreateBook(){
  const {b,busy,create,back}=useDesk()
  const [area,setArea]=useState(''),[name,setName]=useState(''),[owner,setOwner]=useState(b.owner)
  const [s,set]=useState<Industry>({...presets[0]})
  const [step,setStep]=useState(1)
  const ready=!!(area.trim()&&owner.trim())
  return <Sheet key={step} className="create-register" title={step===1?'新建地区档案':'选择首个产业'} sub={step===1?'01 / 02　地区和经办人':'02 / 02　使用模板只带入口径，企业和项目记录从空白开始。'}
    footer={<><Button kind="quiet" onClick={()=>step===1?back():setStep(1)}>返回</Button>
    <Button loading={busy} disabled={!ready||step===2&&!validSector(s)} onClick={()=>step===1?setStep(2):create({demo:false,name:name.trim()||area.trim()+'工作档案',area,owner,sector:cleanSector(s)})}>{step===1?'下一步':'创建并切换'}</Button></>}>
    {step===1?<><div className="register-new">
      <div className="shelf-stage"><ArchiveCover area={area}/></div>
      <div className="vstack">
      <Field name="地区"><input maxLength={32} value={area} placeholder="例如，云梦县" autoFocus onChange={e=>setArea(e.target.value)}/></Field>
      <Field name="档案名称"><input maxLength={40} value={name} placeholder={(area||'地区')+'工作档案'} onChange={e=>setName(e.target.value)}/></Field>
      <Field name="当前经办人"><input value={owner} onChange={e=>setOwner(e.target.value)} maxLength={36}/></Field>
      </div></div>
      <div className="privacy-note"><Database size={18}/><span><Type>新档案默认在本机处理。演练里的企业和回访留在原档案。</Type></span></div>
    </>:<SectorFields s={s} set={set}/>}
  </Sheet>
}
export function Settings(){
  const {b,boot,back,show,save,busy,toast,go}=useDesk()
  const [owner,setOwner]=useState(b.owner)
  const [model,setModel]=useState<ModelId>(b.model)
  const update=async()=>{
    if(await save({type:'profile',owner,model})){back();toast('已更新工作设置')}
  }
  return <Sheet title="工作设置" sub={b.name} footer={<><Button kind="quiet" onClick={back}>取消</Button><Button loading={busy} disabled={!owner.trim()} onClick={update}>保存设置</Button></>}>
    <div className="vstack settings">
      <Field name="当前经办人" help="交接后保留经办记录与行动原负责人。"><input maxLength={36} value={owner} onChange={e=>setOwner(e.target.value)}/></Field>
      <Field name="研判方式">
        <select value={model} onChange={e=>setModel(e.target.value as ModelId)}>
          <option value="deepseek-flash">DeepSeek Flash · 优先响应速度</option>
          <option value="deepseek-v4-pro">DeepSeek V4 Pro · 复杂问题</option>
          <option value="local">仅在本机检索与测算</option>
        </select>
      </Field>
      <div className="config-status">
        <div><Dot kind={boot.status.text&&model!=='local'?'':'gold'}/>文字模型<span>{model==='local'?'仅本机':boot.status.text?'已配置 · '+model:'未配置，使用本地工具'}</span></div>
        <div><Dot kind={boot.status.voice&&model!=='local'&&b.demo?'':'gold'}/>模拟回访<span>{!b.demo?'本地档案已关闭模拟线路':model==='local'||!boot.status.voice?'演练录音':boot.status.voiceModel}</span></div>
        {model!=='local'&&<p>研判会把问题、主体索引与相关证据发给 DeepSeek。{b.demo&&'开麦时，声音会传给阿里百炼。'}仅使用脱敏材料。</p>}
      </div>
      <hr/>
      <div className="row spread"><h3>产业与方法</h3><Button kind="link" size="sm" icon={<Plus size={15}/>} onClick={()=>show({type:'sector'})}>添加产业</Button></div>
      <div>{b.sectors.map(s=><button key={s.id} className="settings-line" onClick={()=>show({type:'sector',sid:s.id})}><SlidersHorizontal size={16}/><b>{s.name}</b><span className="push">{s.mode==='upper'?'外协上限暂估':'仅计明确转单量'}</span></button>)}</div>
      <div className="row spread wrapline"><Button kind="border" onClick={()=>show({type:'books'})} icon={<Map size={16}/>}>地区档案</Button><Button kind="link" icon={<History size={15}/>} onClick={()=>go('journal')}>交接记录</Button></div>
    </div>
  </Sheet>
}
