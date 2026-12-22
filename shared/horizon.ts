import {diagnose,type Assessment} from './analysis.ts'
import {initiative} from './initiative.ts'
import {num,pct,unique} from './format.ts'
import {outreach} from './outreach.ts'

export type Way='pilot'|'upgrade'|'meet'
export type Milestone={
  key:Way
  name:string
  preferred:boolean
  days?:number
  stage:string
  goal:string
  description:string
  target:string
  trigger:'contact'|'existing'|'task'|'verify'|'evidence'|'outcome'
  action:string
  refs:string[]
  source:string
  inquiry?:string
  existing?:string
  focus?:string
}
export function milestones(a:Assessment):Milestone[]{
  const d=diagnose(a),active=initiative(a)
  const project=outreach(a).find(r=>r.role==='project'&&r.o.id===a.lead?.id)
  return d.paths.map(p=>{
    const item:Milestone={key:p.key,name:p.name,preferred:p.key===d.preferred,days:p.days,stage:'',description:p.reason,target:'',goal:'',trigger:'task',action:'',refs:p.refs,source:''}
    const pilot=a.pilot
    if(p.key==='pilot'){
      item.stage='试单准备'
      item.goal='可以开始试单'
      item.target=a.provider?.name||'待核服务方'
      item.source='试单准备期'
      item.action=pilot?'跟进本次试单':'安排试单'
      if(a.target!=null&&a.bottleneck&&!a.result&&a.readiness){
        item.description='用'+item.target+'的 '+num(a.trialHours)+' 小时做验证。准备完成后另计交付，目标是 '+num(a.target)+' 天内完成'+a.s.process+'并通过验收。'
      }
      if(pilot){item.trigger='existing';item.existing=pilot.id}
      else if(a.result){
        item.trigger='outcome'
        item.action='回看本轮试单'
        item.existing=a.result.id
      }else if(!a.bottleneck||!a.readiness||p.days==null){
        item.trigger='verify'
        item.action=a.capacityShortfall?'核实可用排期':a.bottleneck?'查服务条件':'核实共同需求'
        item.inquiry=a.capacityShortfall?'请核对哪几个时段可以连续排产，能不能分批或错峰安排。':!a.bottleneck?'回访更多本地企业，逐家核实'+a.s.process+'实际用时、目标交期和试单意愿。':'请核对每批机时、可用排期、准备周期和试单成本。'
        if(!a.bottleneck)item.description='先核实还有哪些企业遇到同样的'+a.s.process+'问题，再决定是否组织共享服务。'
      }
      if(!a.provider)item.action='寻找本地服务方'
      item.focus=a.bottleneck?a.provider?.id:active.probe?.id??a.slow[0]?.org.id
    }else if(p.key==='meet'){
      item.stage='新厂试产'
      item.goal='新厂可试产'
      item.target=a.lead?.name||'待核项目方'
      item.source='新建周期'
      item.action='安排约谈'
      item.focus=a.lead?.id
      if(['hold','blocked','check'].includes(a.verdict)){
        item.trigger='contact'
        item.action=!a.lead?'补录项目':a.verdict==='check'?'先核项目条件':'核对分期条件'
        if(a.verdict==='hold'&&a.rate&&a.load!=null){
          item.description='现有订单覆盖 '+pct(a.load,a.rate)+'，低于 '+pct(a.rate)+' 约谈线。先问项目方能否缩小一期规模，再看订单够不够。'
        }
        if(a.verdict==='blocked')item.description=a.support+'。先核实能否分期投产，以及首期的最低需求。'
        item.inquiry=project?.question||p.reason
      }else if(active.meet){
        item.trigger='existing'
        item.existing=active.meet.id
        item.action='查看约见安排'
      }
    }else{
      item.stage='改造调试'
      item.goal='改造可调试'
      item.target=a.provider?.name||'待核技改主体'
      item.source='技改周期'
      item.action='核查技改成本'
      item.focus=a.provider?.id
      if(a.capacityShortfall)item.description='现有机时只够 '+num(a.maxBatches)+' 批。先和'+item.target+'核对改造后能否补足缺口，另查停机成本。'
      if(!a.provider){item.action='查找技改主体';item.trigger='verify';item.inquiry=p.reason}
    }
    item.refs=unique(item.refs)
    return item
  }).sort((x,y)=>(x.days??Infinity)-(y.days??Infinity))
}
export function outlook(row:Milestone,at:number){
  if(row.days==null)return {ready:false,status:'周期待核',remaining:null}
  const diff=+(row.days-at).toFixed(6)
  return {ready:diff<=0,status:diff>0?'还差 '+num(diff,3)+' 天':row.goal,remaining:Math.max(0,diff)}
}
