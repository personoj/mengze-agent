import { useMemo } from 'react'
import { Building2, Check, Clock3, FileText, FolderSearch, Gauge, Landmark, MapPinned, Network, ListOrdered, ShieldCheck, Workflow } from 'lucide-react'
import type { Inquiry,Plan,SourceTool,ToolName } from '../../shared/types.ts'
import {adjustedCounty} from '../../shared/study-question.ts'
import { assess, diagnose } from '../../shared/analysis.ts'
import { intents,isScenario,localPlan,scenarioWords } from '../../shared/agent.ts'
import { displayValue,num,pct,unique } from '../../shared/format.ts'
import { useDesk } from '../store.tsx'
import { Type,Vignette } from '../Type.tsx'
import { Mark } from '../ui.tsx'
import './investigation.css'

type Step={phase:string,text?:string,tool?:SourceTool,selected?:Plan}
export function Investigation({question,log,sid,parent,mode}:{question:string,log:Step[],sid?:string,parent?:Inquiry,mode:string}){
  const {b}=useDesk()
  const suggestion=useMemo(()=>localPlan(b,question,parent,sid),[b,question,parent,sid])
  const chosen=log.find(x=>x.selected)?.selected
  const phase=log.at(-1)?.phase
  const clues=log.map(r=>r.tool).filter(t=>!!t)
  const units=unique(clues.map(t=>t.name))
  const plan=chosen??(!suggestion.unmatched?suggestion.plan:undefined)
  const a=plan?assess(b,plan.sid,plan):undefined
  const names=unique(clues.flatMap(t=>t.refs))
  const files=unique(b.facts.filter(f=>names.includes(f.id)).map(f=>f.org)).map(k=>b.orgs.find(o=>o.id===k)?.name)
  const facts=names.map(id=>b.facts.find(f=>f.id===id)).filter(f=>!!f)
  const stamp=plan?.intent==='study'?'县域初判':plan?.compare?'跨产业 · '+plan.compare.length+' 项':a?.s.name
  const measure=a?.blocked[0]
  const icon={查流空间联系:MapPinned,查规划与任务:Landmark,回查历次研判:Clock3,算县域分型:Landmark,查本地记录:FolderSearch,算订单覆盖率:Gauge,核对园区余量:Building2,找对接对象:MapPinned,比较补链路径:Workflow,查证据缺口:ShieldCheck,看产业联系:Network,排任务顺序:ListOrdered}
  function result(key:ToolName){
    if(!a||!plan)return ''
    if(plan.compare)return plan.compare.length+' 个产业 · '+unique(clues.filter(t=>t.name===key).flatMap(t=>t.refs)).length+' 条依据'
    switch(key){
      case '查流空间联系':case '查规划与任务':return clues.find(t=>t.name===key)?.text.split('。')[0]?.slice(0,29)??''
      case '回查历次研判':{
        const past=clues.find(t=>t.name===key)?.pair
        return past?pct(past.baseline.load,past.baseline.gate)+' → '+pct(past.latest.load,past.latest.gate):'暂无可比版本'
      }
      case '算县域分型':return adjustedCounty(a.study.data,plan).kind+' · 式（7-3）'
      case '查本地记录':return clues.find(t=>t.name===key)!.refs.length+' 条匹配'
      case '算订单覆盖率':return a.cap&&a.load!=null?num(a.volume)+' / '+num(a.cap)+' '+a.s.unit+' · '+pct(a.load):'还缺产量口径'
      case '核对园区余量':return measure?a.support:a.unclear?'余量待核实':'厂房与电力够用'
      case '找对接对象':return a.leads.length+' 个项目线索 · '+a.providers.length+' 家本地供方'
      case '比较补链路径':return diagnose(a).action
      case '看产业联系':return a.slow.length?'有 '+a.slow.length+' 家企业等'+a.s.process:'对照项目和园区记录'
      case '查证据缺口':return a.gaps.length?'发现 '+a.gaps.length+' 处待核项':'未见直接冲突'
    }
  }
  const status=plan?.intent==='study'?'核对县域统计与企业反馈':phase==='fallback'?log.at(-1)?.text:phase==='write'?'核对来源，整理会商意见':chosen?'核对订单与承接条件':'检索产业与项目档案'
  return <div className="investigation" aria-live="polite">
    <div className="question-file">
      <div className="query-sub">{b.area} {stamp&&<> <span>/</span> {stamp}</>}</div>
      <h3><Type>{question}</Type></h3>
      {a&&!plan?.compare?<Vignette s={a.s} className="query-stamp"/>:<div className="query-stamp plain-stamp"><Mark size={57}/></div>}
      <div className="query-line"/>
    </div>
    <div className="investigate-status">
      <div className="measuring"><i/><i/><i/><i/><i/></div>
      <span>{status}</span><small>{chosen&&isScenario(chosen)?'按假设试算':mode}</small>
    </div>
    <div className="query-sources">
      {chosen&&units.length?<>
        {units.map((name,i)=>{
          const Icon=icon[name]
          return <div key={name} className="query-source" style={{animationDelay:i*.058+'s'}}>
            <span className="source-sign"><Icon size={16}/></span><span>{name}</span>
            <b className={measure&&name==='核对园区余量'?'needs':''}><Type>{result(name)}</Type></b>
            <Check size={14}/>
          </div>
        })}
      </>:<div className="gather-files">
        {b.sectors.slice(0,5).map((s,i)=><div className={'dossier '+(s.id===a?.s.id?'foreground':'')} key={s.id} style={{'--pos':i} as React.CSSProperties}>
          <i/><div><b>{s.name}</b><span>{b.orgs.filter(o=>o.sid===s.id).length} 份档案</span></div>
        </div>)}
      </div>}
    </div>
    {files.length>0&&<div className="query-summary"><FileText size={15}/><span>{files.slice(0,4).join('、')}{files.length>4?'等':''}</span><b>{facts.length} 条依据</b></div>}
  </div>
}
