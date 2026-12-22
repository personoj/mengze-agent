import { BookOpenText, ChartNoAxesCombined, Factory, FileText, Globe2, LandPlot, ListOrdered, PanelsTopLeft, Waves } from 'lucide-react'
import type { Book, Frame, Tool, Intent } from './types.ts'
import { series } from '../../shared/flows.ts'
import { goals,focusGoal } from '../../shared/planning.ts'

// Labels are presentation only. Historical records and the planner keep their stable keys.
export const labels:Record<Tool,string>={
  地方档案:'地方档案',规划依据:'规划原文',流空间:'流空间',产业园区:'产业园区',承载条件:'园区承载',
  订单测算:'订单核算',共生研判:'共生诊断',产业排序:'产业排序',共享排产:'共享排产',
}
export const glyph={地方档案:BookOpenText,规划依据:FileText,流空间:Globe2,产业园区:LandPlot,承载条件:Factory,
  订单测算:ChartNoAxesCombined,共生研判:Waves,产业排序:ListOrdered,共享排产:PanelsTopLeft}
export const collections:{name:string;tools:Tool[]}[]=[
  {name:'查资料',tools:['地方档案','规划依据','流空间']},
  {name:'看项目',tools:['产业园区','承载条件','订单测算']},
  {name:'定方向',tools:['共生研判','产业排序','共享排产']}
]
export const tasks:Record<Tool,Intent>={地方档案:'资料检索',规划依据:'规划研究',流空间:'区域联系',产业园区:'园区配套',承载条件:'园区配套',订单测算:'项目评估',共生研判:'产业研判',产业排序:'产业研判',共享排产:'产业研判'}
export const independent=(type:Tool)=>['共生研判','产业排序','规划依据','流空间'].includes(type)
export function promptFor(type:Tool,b:Book,sid:string){
 const sector=b.sectors.find(s=>s.id===sid)??b.sectors[0]
 const lead=b.orgs.find(o=>o.sid===sid&&o.kind==='招商线索')
 const name=sector.name,project=lead?.name||name
 switch(type){
   case '地方档案':return '找出'+name+'企业的走访记录和待核实的事项。'
   case '规划依据':return '孝感市国土空间总体规划对存量用地有什么要求？请定位批复原文。'
   case '流空间':return '比较武汉、深圳与孝感的技术流，先去哪里找产业伙伴？'
   case '产业园区':return '在产业园区里，哪些'+name+'企业可以协作？'
   case '承载条件':return project+'的厂房和配电需求能否满足？'
   case '订单测算':return project+'的订单覆盖率是多少，达到约谈条件了吗？'
   case '共生研判':return b.area+'的产业集群和园区是什么共生类型？先查什么？'
   case '产业排序':return '按照'+goals[focusGoal(b)].label+'的目标，全县应该优先办什么？'
   case '共享排产':return name+'的共享排产能安排几批？'
 }
}

export function scopeOf(f:Frame){
 const g=f.geo!
 return (g.scope==='yunmeng'?'云梦县':g.scope==='xiaogan'?'孝感市':'城际')+' · '+(g.dir==='in'?'流入':'流出')+' · '+series[g.kind].title
}
export function activity(b:Book,f:Frame,tools:Tool[]){
 const name=b.orgs.find(o=>o.id===f.org)?.name||b.sectors.find(v=>v.id===f.sid)?.name||b.area
 const t=tools[0]
 if(t==='流空间'&&f.geo){
   const g=f.geo,where=g.scope==='yunmeng'?'云梦县':'孝感市'
   const who=g.targets.join('、')
   const pair=g.dir==='in'?(who||'各地')+'流入'+where:where+'流向'+(who||'各地')
   return (g.targets.length>1?'对比':'核查')+pair+'的'+({people:'人口迁徙指数',capital:'对外投资记录',tech:'联合专利联系'}[g.kind])
 }
 if(t==='地方档案'&&f.intent==='更新资料')return '核对'+(f.countywide?'本地企业':name)+'的原话和统计周期'
 if(t==='订单测算'&&f.records.some(r=>r.kind==='买方分配'))return '核对买方分配，重算新线可争取量'
 if(t==='承载条件')return '比较'+name+'的用电、厂房需求与园区余量'
 if(t==='共生研判')return '对照'+b.area+'的企业数量与产出变化'
 if(t==='规划依据'){
   if(/鄂政|文号|原文|公报/.test(f.query))return /存量/.test(f.query)?'查找批复中的存量用地条款':'按发文信息核对原文'
   return '核对'+(/用地|国土/.test(f.query)?'国土空间规划':goals[focusGoal(b)].short)+'的政策依据'
 }
 if(t==='产业排序')return '按“'+goals[focusGoal(b)].label+'”比较产业约束'
 if(t==='产业园区')return '核对园区内的供需关系'
 if(t==='订单测算')return '核实可转订单，再对照项目约谈线'
 if(t==='共享排产')return '核对可用机时和等待试样的企业'
 return t==='地方档案'?'查找'+(f.countywide?b.area:name)+'的原始记录':''
}
