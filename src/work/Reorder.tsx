import {useId} from 'react'
import {ChevronDown,FileCheck2,Layers,MapPinned} from 'lucide-react'
import {council} from '../../shared/council.ts'
import {num} from '../../shared/format.ts'
import {proposal} from '../../shared/mandate.ts'
import {preferredCase} from '../../shared/memory.ts'
import type {Assessment} from '../../shared/analysis.ts'
import {useDesk} from '../store.tsx'
import {Type,Vignette} from '../Type.tsx'
import {AgentName} from '../strategy/Literature.tsx'
import {Emblem} from '../strategy/Emblems.tsx'
import {Button} from '../ui.tsx'
import {carry} from './carry.ts'
import {materialSound} from '../sounds.tsx'
import './reorder.css'

/** Restore the actual previous ordering only for the same recorded pilot.
 * Selecting a different development goal later is a separate cause. */
export function Reorder({a}:{a:Assessment}){
 const {b,go,save,show,busy}=useDesk()
 const desk=council(b)
 const prev=desk.trial?.id===a.result?.id&&desk.moved?desk.was:desk.order
 const next=desk.order
 const top=desk.rows[0],pilot=a.result,impact=a.impact
 const id=useId().replace(/\W/g,'')+'priority'
 if(!top||!impact||!pilot?.outcome)return null
 const n=next.indexOf(a.s.id)
 const resolved=!!a.completedTrial
 const moved=prev[0]!==next[0]
 const leaders=next.slice(0,3)
 const old=prev.filter(k=>leaders.includes(k))
 const focused=top.sid===a.s.id
 const follow=proposal(b,top.sid)
 const name=top.a.s.name,nextFirm=top.a.lead?.name||name
 const trouble=top.a.blocked[0]
 const cap=trouble?trouble.m==='power'?'电力':'厂房':''
 const nextTitle=trouble?'先补'+nextFirm+'的'+cap+'缺口':follow.title
 const orders=a.purchase?.orders
 const past=!!(orders&&orders.stage!=='empty'||a.purchase?.n!=null)
 const ready=resolved&&!past&&!focused
 const units=trouble?.m==='power'?' kVA':' ㎡'
 const gap=trouble?num(-trouble.rest!,3)+units:''
 const head=focused?impact.title:ready?a.s.name+'转入跟踪，'+name+'先办':nextTitle
 const result=pilot.outcome
 const why=trouble?nextFirm+'还缺 '+gap+'，先核实'+(trouble.m==='power'?'接电':'交付')+'日期。':follow.reason
 const orderText=a.purchase?.n==null?'本地采购仍要看首单。':a.purchase?.status+'。'
 const summary=focused?impact.note:ready?num(result.count)+' 批都在 '+num(pilot.target)+' 天内通过，'+orderText:past?(a.purchase?.desc||'采购跟踪仍在继续。'):impact.note
 function full(){carry('priority',()=>go('insight'))}
 async function assign(){
    if(focused||busy)return
    const issued=await save({type:'issue',sid:top.sid})
    const item=issued?.assignments?.at(-1)
    if(!item)return
    materialSound.cue('stamp')
    carry('assign',()=>go('cases',item.inquiry,'base','assignment'))
 }
 const status=(k:string)=>{
   if(k===a.s.id)return !impact.quality?'验收未过':!impact.met?'交样超期':!impact.withinBudget?'支出超预算':!a.completedTrial?'继续试单':past?'在跟踪采购':'跟踪首单'
   const item=desk.rows.find(row=>row.sid===k)
   if(!item)return ''
   if(item.a.blocked[0]){
     const t=item.a.blocked[0]
     return '缺 '+num(-t.rest!,3)+(t.m==='power'?' kVA':' ㎡')
   }
   const seq=item.a.slow.length
   return seq===1?'再问一家':seq?seq+' 家待解':'继续观察'
 }
 const color=(k:string)=>k===a.s.id?'#b57736':k===next[0]?'#086b57':'#688982'
 const target=(k:string)=>k===a.s.id?show({type:'task',id:pilot.id}):go('insight',k,preferredCase(b,k)?.id)
 return <section className={'reorder-board '+(moved?'reshuffled':'unchanged')}>
   <div className="reorder-lead">
     <AgentName office="strategy" size={50} detail={num(result.count)+(result.deliveries?.length?' 份试单回执已纳入研判':' 批试单已纳入研判')}/>
     <h2><Type>{head}</Type></h2>
     <p><Type>{summary}</Type>{ready&&<Type>{why}</Type>}</p>
     <div className="reorder-issue">
       {!focused&&<Button className="assign-now" icon={<Emblem office="decision" size={30}/>} loading={busy} onClick={assign}>{trouble?'交办'+cap+'核查':'交办'+name+'任务'}</Button>}
       <button className="back-next" onClick={full}><Layers size={17}/><b><Type>看全县任务</Type></b></button>
     </div>
   </div>
   <div className="reorder-boardview" aria-label={moved?'试单回执改变的优先次序':'当前任务次序'}>
    <div className="reorder-source">
      <small><Type>{moved?'试单前':'产业事项'}</Type></small>
      {old.map(k=><div key={k}><span><Type>{String(prev.indexOf(k)+1).padStart(2,'0')}</Type></span><b><Type>{desk.rows.find(r=>r.sid===k)!.a.s.name}</Type></b></div>)}
    </div>
    <svg className="reorder-stream" viewBox={'0 0 170 '+old.length*50} preserveAspectRatio="none" aria-hidden>
      {[...old].sort((k,j)=>next.indexOf(j)-next.indexOf(k)).map(k=>{
        const a=old.indexOf(k)*50+25,b=leaders.indexOf(k)*50+25
        const d='M7 '+a+' C79 '+a+' 91 '+b+' 163 '+b
        const bright=leaders.indexOf(k)===0
        const width=bright?7.4:k===top.sid||a!==b?5.4:3.6
        return <g key={k}>
          <defs><linearGradient id={id+k} gradientUnits="userSpaceOnUse" x1="0" x2="170" y1={a} y2={b}><stop stopColor={color(k)} stopOpacity=".28"/><stop offset="1" stopColor={color(k)}/></linearGradient></defs>
          <path d={d} stroke="#f2f6ed" fill="none" strokeWidth={width+7.5}/>
          <path d={d} stroke={color(k)} fill="none" strokeOpacity=".13" strokeWidth={width} strokeLinecap="round"/>
          <path d={d} className="order-stream" pathLength="1" stroke={'url(#'+id+k+')'} fill="none" strokeWidth={width} strokeLinecap="round"/>
          <circle cx="7" cy={a} r="4" fill="#f6f7ef" stroke={color(k)} strokeWidth="2"/>
          <circle cx="163" cy={b} r={bright?6:5} fill={color(k)} stroke="#fffcf1" strokeWidth="2"/>
          <circle className="order-flight" r="4" fill="#ffecad" stroke={color(k)} strokeWidth="2">
             <animateMotion dur="1.55s" path={d} fill="freeze"/>
          </circle>
        </g>
      })}
    </svg>
    <div className="reorder-destination">
     <small><Type>{moved?'回单核对后':'本轮顺序'}</Type></small>
     {leaders.map((k,i)=>{
       const item=desk.rows[i]
       return <button key={k} className={i===0?'first':''} onClick={()=>target(k)}>
         <span><Type>{String(i+1).padStart(2,'0')}</Type></span>
         <b><Type>{item.a.s.name}</Type></b>
         <em><Type>{status(k)}</Type></em>
         <Vignette s={item.a.s}/>
       </button>
     })}
    </div>
   </div>
 </section>
}
