import {useId}from'react'
import {Landmark,BookOpen}from'lucide-react'
import {council}from'../../shared/council.ts'
import {goals,focusGoal,type Goal}from'../../shared/planning.ts'
import {proposal}from'../../shared/mandate.ts'
import {runTools}from'../../shared/agent.ts'
import type{Book}from'../../shared/types.ts'
import {Type}from'../Type.tsx'
import {useDesk}from'../store.tsx'
import {uniqueLine,type Sheet}from'./record.ts'
import {Clip}from'../strategy/Emblems.tsx'

export function requestedGoal(words:string):Goal|undefined{
 if(!/换成|换个|改为|改成|本期先|全县先|比起|假如|如果|优先|侧重|头等|改抓|调成|改到|把目标|考虑把|以.+为目标/.test(words))return
 if(/加快.{0,5}投产|项目.{0,5}投产|让.{0,6}投产|投产优先|先投产|优先投产|先抓投产|改成投产|开工落地/.test(words))return 'opening'
 if(/关键工艺|补.{0,3}工艺|技术攻关|突破工艺|工艺优先|先抓工艺/.test(words))return 'skills'
 if(/本地配套率|提升.{0,3}配套|改回配套|配套优先|先抓配套|优先本地配套/.test(words)&&!/为什么|为何|依据/.test(words))return 'supply'
}

export type GoalResult={
 before:Goal,next:Goal,prior:string[],order:string[],names:string[],measures:string[],
 title:string,check:string,document?:string,applied:boolean
}
export function agendaPreview(b:Book,g:Goal,question:string,original?:GoalResult){
 const before=original?.before??focusGoal(b)
 const candidate:Book=original||g===before?b:{...b,targets:[...b.targets??[],{id:'preview',at:'',actor:b.owner,goal:g}]}
 const now=council(b),next=council(candidate)
 const row=next.rows[0],plan=proposal(candidate,row.sid)
 const prior=original?.prior??now.order
 const same=g===before&&!original
 const result:GoalResult={before,next:g,prior,order:next.order,names:next.rows.map(x=>x.a.s.name),measures:next.rows.map(x=>x.measure),
   title:plan.title,check:plan.check,document:plan.policy[0]?.id,applied:!!original||same}
 const change=(prior[0]!==row.sid?row.a.s.name+'会排到第一。':'仍然先办'+row.a.s.name+'。')
 const what=original?'已将本期目标改为“'+goals[g].label+'”。先办'+row.a.s.name+'。':same?'本期已经在按“'+goals[g].label+'”排。先办'+row.a.s.name+'。':'如果先'+goals[g].label+'，'+change
 const why=plan.reason.split('。').filter(Boolean)
 const summary=why.slice(0,2).join('。')+'。'
 return uniqueLine({user:question,object:'goal',act:'strategy',agenda:result,ref:row.sid,
   intro:result.applied?undefined:'我按这个目标重排一次，原来的安排先不动。',
   job:{kind:'plan',name:original?'调整本期产业任务':same?'查看当前任务顺序':'比较发展目标',detail:goals[g].label+' · '+next.rows.length+' 项产业任务'},
   line:what,detail:summary,proof:plan.refs,lookup:runTools(candidate,{sid:row.sid,intent:'fit',tools:['查规划与任务','核对园区余量','查证据缺口']},question)})
}

export function GoalChange({s}:{s:Sheet}){
 const {show}=useDesk()
 const salt=useId().replace(/\W/g,'')
 const d=s.agenda
 if(!d)return null
 const top=d.order.slice(0,3),old=d.prior.filter(v=>top.includes(v))
 const name=(sid:string)=>d.names[d.order.indexOf(sid)]
 return <div className="goal-order paper-pile">
   <Clip/>
   <div className="w-document-heading"><Landmark size={21}/><strong><Type>{d.applied?'本期目标':'目标试排'}　·　{goals[d.next].label}</Type></strong></div>
   <h2><Type>{d.title}</Type></h2>
   <div className="goal-chart">
    <div><b><Type>{goals[d.before].short}</Type></b>{old.map(k=><p key={k}><Type>{name(k)}</Type></p>)}</div>
    <svg aria-hidden="true" viewBox={'0 0 150 '+top.length*50} preserveAspectRatio="none">
     {[...top].reverse().map(k=>{
       const a=old.indexOf(k)*50+25,b=top.indexOf(k)*50+25,hot=k===top[0],c=hot?'#007361':a===b?'#87a397':'#c78b47'
       const path='M7 '+a+' C70 '+a+' 80 '+b+' 143 '+b
       return <g fill="none" key={k}>
        <defs><linearGradient gradientUnits="userSpaceOnUse" id={salt+k} x1="0" x2="150" y1={a} y2={b}><stop stopColor={c} stopOpacity=".36"/><stop offset="1" stopColor={c}/></linearGradient></defs>
        <path d={path} stroke="#faf9ed" strokeWidth="13"/>
        <path d={path} stroke={'url(#'+salt+k+')'} strokeWidth={hot?7:4} pathLength="1" strokeLinecap="round" className="order-stream"/>
        <circle cx="6" cy={a} r="4" fill="#f9f8ee" stroke={c} strokeWidth="2"/><circle cx="144" cy={b} r={hot?5:4} fill={c}/>
       </g>
     })}
    </svg>
    <div><b><Type>{goals[d.next].short}</Type></b>{top.map((k,i)=><p key={k}><Type>{name(k)}</Type><span><Type>{d.measures[i]}</Type></span></p>)}</div>
   </div>
   <button className="goal-question" disabled={!d.document} onClick={()=>d.document&&show({type:'literature',id:d.document})}>
    <BookOpen size={19}/><Type>{d.check}</Type>
   </button>
 </div>
}
