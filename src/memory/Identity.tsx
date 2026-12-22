import {memo,useId,useState} from 'react'
import { Quote } from 'lucide-react'
import { label,displayValue,num,fullDate,mmdd,pct,recordKind,unit } from '../../shared/format.ts'
import type {Assessment} from '../../shared/analysis.ts'
import type {Fact,Organization,Metric,Industry} from '../../shared/types.ts'
import {useDesk} from '../store.tsx'
import { Type, Vignette } from '../Type.tsx'
import {Cast,stockShape} from '../model/Stock.tsx'
import {Pouch} from '../press/pouch.tsx'
import {briefName} from '../press/art.ts'
import {Garden} from '../model/Garden.tsx'
import {clipSource,FactReplay,recording} from '../Replay.tsx'
import {Trace,useWaveform} from '../model/QuoteMark.tsx'
import {Material,url,count,Pencil} from './materials.tsx'
import './identity.css'

function ReportBook({id,value}:{id:string,value?:string}){
 return <svg className="folder-book" viewBox="0 0 144 140" aria-hidden="true">
   <Material id={id}/>
   <ellipse cx="78" cy="123" rx="66" ry="12" fill={url(id+'shade')}/>
   <g transform="matrix(1 -.108 -.046 1 22 22)">
     <rect x="-2" y="9" width="95" height="103" rx="6" fill="#214c41"/>
     <rect x="1" y="5" width="90" height="104" rx="4" fill={url(id+'paper')} stroke="#938566" strokeWidth=".5"/>
     {count(4).map(i=><path key={i} d={`M5 ${103+i*1.53}H89`} stroke="#b6ad8c" opacity=".7" strokeWidth=".54"/>)}
     <rect x="-3" y="-2" width="96" height="105" rx="6" fill={url(id+'book')}/>
     <rect x="-3" y="-2" width="96" height="105" rx="6" fill={url(id+'woven')}/>
     <path fill={url(id+'brass')} d="M7-2H9V103H7Z"/>
     <rect x="15" y="5" width="71" height="91" rx="4" stroke="#c7b271" fill="none" strokeWidth=".87"/>
     <path d="M20 63H81M20 67H59M20 71H66" stroke="#efd48a" strokeWidth="1" opacity=".55"/>
     <path d="M24 48h51M24 45h51" stroke="#e8c579" strokeWidth="1"/>
     {[6,16,22,28,23,34,33,40].map((n,i)=><rect key={i} x={26+6.34*i} width="4.6" y={44-n*.73} height={n*.73} fill={url(id+'brass')}/>)}
     <text x="48" y="60" fill="#fce8ae" fontFamily="Georgia,serif" fontSize="12.4" textAnchor="middle" fontWeight="bold">{value??'—'}</text>
     <g transform="translate(94 19)"><Pencil id={id}/></g>
   </g>
 </svg>
}
function SoftRolls({id,s}:{id:string,s:Industry}){
 return <svg className="folder-rolls" viewBox="0 0 136 120" aria-hidden="true">
   <Cast id={id} shape="film" sector={s}/>
   <ellipse cx="69" cy="104" rx="62" ry="13" fill={url(id+'shadow')}/>
   {[['jade',41,20],['gold',84,19],['cedar',64,32]].map(([m,x,y])=>
     <g key={m} transform={`translate(${x} ${y})`}>
       <ellipse cy="72" cx="3" rx="27" ry="13" fill={url(id+'shadow')}/>
       <use href={'#'+id+m}/>
     </g>
   )}
 </svg>
}
function Stockpile({id,s,metal,variant}:{id:string,s:Industry,metal:boolean,variant:number}){
 const shade=metal?'slate':'frost'
 return <svg className="folder-batch" viewBox="0 0 146 128">
   <Material id={id}/><Cast id={id+'c'} shape={metal?'metal':'freight'} sector={s}/>
   <ellipse cx="75" cy="106" rx="68" ry="18" opacity=".64" fill={url(id+'shade')}/>
   <path d="M3 103L47 79H140L106 108H3Z" fill="#d7bd8d"/>
   <path d="M3 103H104V114H3ZM104 103L140 79V89L104 114Z" fill="#885e37"/>
   <path d="M3 103H104V107H3ZM3 111H104V114H3Z" fill="#d9b37b"/>
   <path d="M10 107H51V111H10ZM59 107H97V111H59Z" fill="#503c2b"/>
   <path d="M104 103L140 79V83L104 107Z" fill="#b98e5a"/>
   <use href={'#'+id+'c'+(metal?'gold':'jade')} transform="translate(110 36) scale(.69)"/>
   <use href={'#'+id+'c'+shade} transform="translate(87 12)"/>
   <use href={'#'+id+'c'+(variant%2?'jade':shade)} transform="translate(33 24)"/>
   <use href={'#'+id+'c'+(variant%2?shade:metal?'gold':'jade')} transform="translate(74 37) scale(.92)"/>
 </svg>
}
export const IdentityArt=memo(function IdentityArt({a,o}:{a:Assessment,o:Organization}){
 const id=useId().replace(/[^a-z0-9]/gi,'')+'org'
 const index=a.local.findIndex(x=>x.id===o.id)
 const s=a.s
 const shape=stockShape(s)
 const press=o.id===a.provider?.id
 const product=index>=0&&!press&&s.name==='食品包装'&&['hechuan','zefeng','tinglan','rice','lotus'].includes(o.id)
 const share=a.get(o,'share').n
 const graphic=o.kind==='园区'?<Garden sector={s}/>:
  o.kind==='产业部门'?<ReportBook id={id} value={share!=null?pct(share):undefined}/>:
  o.kind==='招商线索'?<Vignette s={s}/>:
  product?<Pouch job={{id:o.id,name:o.name,style:index,title:briefName(o.name,index),active:true}}/>:
  shape==='film'?<SoftRolls id={id} s={s}/>:press?<Garden sector={s}/>:<Stockpile id={id} s={s} metal={shape==='metal'} variant={index}/>
 return <div className={'identity-art'+(product?' identity-sample':'')} aria-hidden="true">{graphic}</div>
})

export function facets(a:Assessment,o:Organization){
 const s=a.s,id=o.id
 const get=(m:Metric)=>a.get(o,m)
 const labelOf=(metric:Metric)=>({open:'年可转单量',gross:'年外协量',bound:'客户指定',lead:s.process+'周期',goal:'期望交期',space:'可用厂房',power:'可用电力',slots:'空闲机时',landed:'首笔采购',needPower:'用电需求',needSpace:'厂房需求'} as Partial<Record<Metric,string>>)[metric]??label(metric,s)
 const receipt=a.result?.outcome?.deliveries?.find(x=>x.org===id)
 const candidates:Metric[]=o.kind==='园区'?['power','space','occupancy']:o.kind==='产业部门'?['share','operating','output']:
   o.kind==='招商线索'?['capacity','gate','needPower','needSpace','newDays']:
   a.provider?.id===id||o.kind==='服务机构'?['slots','batchHours','trialDays','retrofitDays']:
   ['landed','open','gross','lead','bound','goal','supply','demand']
 type Link={label:string,text:string,fact?:Fact,action?:string,doubt?:string}
 const points:Link[]=[]
 for(const m of candidates){
   const v=get(m)
   if(v.fact){
     const text=typeof v.fact.value==='number'?num(v.fact.value,3)+(unit(m,s)==='%'?'':' ')+unit(m,s):displayValue(v.fact,s)
     points.push({label:labelOf(m),text,fact:v.fact})
   }else if(v.refs.length){
     points.push({label:labelOf(m),text:v.issue||'待问',fact:a.facts.find(f=>f.id===v.refs.at(-1)),doubt:v.issue})
   }
 }
 const actual=receipt&&{label:'试单交期',text:num(receipt.days)+' 天',action:a.result!.id,doubt:!receipt.passed?'验收未过':undefined}
 if(actual)points.splice(points.some(x=>x.fact?.metric==='landed')?1:0,0,actual)
 return points
}

export function FolderCard({a,o,items}:{a:Assessment,o:Organization,items:Fact[]}){
  const {go}=useDesk()
  const g=a.gaps.find(g=>g.org.id===o.id)
  const metric=facets(a,o).find(x=>!x.doubt)
  const caption=metric?metric.label+(metric.fact?.metric==='gross'&&g?.metric==='open'?' · 转单量待问':''):o.person||o.place||'待补记录'
  return <button className="paper org-card folder-card" onClick={()=>go('files',o.id)}>
    <div className="folder-body">
      <div className="folder-type"><span>{a.s.name}</span><i/>{o.kind}</div>
      <h3><Type>{o.name}</Type></h3>
      <div className="folder-key">{metric&&<strong><Type>{metric.text}</Type></strong>}<span>{caption}</span></div>
    </div>
    <IdentityArt a={a} o={o}/>
    <div className="folder-foot">
      <span>{items.length} 条证据</span>{items[0]&&<span>{mmdd(items[0].date)} 更新</span>}
      {g&&<span className={'folder-flag '+(g.type==='冲突'||g.type==='口径不符'?'error':'')}>{g.type}</span>}

    </div>
  </button>
}

export function Exhibit({a,o}:{a:Assessment,o:Organization}){
  const {show,b,go}=useDesk()
  const links=facets(a,o).slice(0,4)
  const quote=a.usable.findLast(f=>f.org===o.id&&f.interview&&f.metric==='open')??a.usable.findLast(f=>f.org===o.id&&f.interview)
  const rec=quote&&recording(b,quote)
  const timing=useWaveform(clipSource(b.id,rec?.clip),rec?.text??'')
  const [p,setProgress]=useState(0)
  return <section className="identity-sheet">
    <div className="identity-photo">
      <IdentityArt a={a} o={o}/>
      <button className="locate-identity" onClick={()=>go('files',o.sid,'atlas',o.id)}>产业联系</button>
    </div>
    <div className="identity-figure">
      {links.length>0&&<div className="identity-values">
        {links.map((x,i)=><button key={i} onClick={()=>x.action?show({type:'task',id:x.action}):x.fact&&show({type:'evidence',id:x.fact.id})}>
          <span>{x.label}</span><b><Type>{x.text}</Type></b>
          <small className={x.doubt?'fault':''}>{x.doubt??(x.fact?recordKind(x.fact):'试单回单')}</small>
        </button>)}
      </div>}
      {quote?<div className="identity-voice">
        <Quote size={15}/><button className="identity-said" onClick={()=>show({type:'interview',id:quote.interview!})}>
          <span>{quote.correction?'校订前原话':o.person.split(' · ')[0]||o.name}</span>{quote.quote}</button>
        {timing&&<Trace timing={timing} p={p}/>}
        <FactReplay f={quote} onFrame={setProgress} onRelease={()=>setProgress(0)}/>
      </div>:<div className="identity-about">{o.about||'还没有主体简介'}</div>}
    </div>
  </section>
}
