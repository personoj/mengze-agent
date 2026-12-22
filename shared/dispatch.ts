import {assess} from './analysis.ts'
import {asNumber} from './extract.ts'
import {differentPeriod} from './period.ts'
import {num,pct,relative} from './format.ts'
import type {Book,Inquiry,Plan} from './types.ts'
import {readAssumptions} from './assumptions.ts'
import {projected} from './lookback.ts'

/** A single variable can be decisive only if the other loads are known.
 * Work from the inquiry's live conditions. Never treat the gross purchase
 * total as a promise, or a tentative value as an archived fact. */
export function pivot(b:Book,q?:Inquiry,includeKnown=false){
 if(!q||['compare','study'].includes(q.plan.intent)||projected(q.plan))return
 const a=assess(b,q.sid,q.plan)
 if(a.cap==null||a.rate==null||a.threshold==null||a.blocked.length||a.unclear||a.rows.some(r=>r.missing))return
 const uncertain=a.rows.filter(r=>r.estimated&&r.gross.n!=null)
 const row=uncertain[0]??(includeKnown?a.rows.find(r=>r.open.n!=null&&r.gross.n!=null):undefined)
 if(!row||row.gross.n==null||uncertain.length>1)return
 const base=+(a.volume-row.amount).toFixed(6)
 const max=+Math.max(0,row.gross.n-(row.bound.n??0)).toFixed(6)
 const required=+Math.max(0,a.threshold-base).toFixed(6)
 const active=a.actions.findLast(t=>t.kind==='meet'&&(t.status==='open'||t.status==='paused')&&t.inquiry===q.id)
 const anchor=a.gaps.find(g=>g.org.id===row.org.id&&g.metric==='open')
 const buyer=row.org.name,unit=a.s.unit,lead=a.lead?.name??'项目方'
 const threshold=a.threshold,cap=a.cap,rate=a.rate
 const decisive=required>0&&required<=max
 const rest=a.rows.filter(r=>r.org.id!==row.org.id)
 const othersReady=rest.every(r=>r.isVerified)
 const meeting=active?relative(active.due):''
 const clause=decisive?buyer+'至少要能转 '+num(required,3)+' '+unit+'，订单覆盖率才能达到 '+pct(rate)+'。':required===0?'其余企业的订单已达到约谈线。':'即使全部计入，订单量也不足。'
 return {a,q,row,buyer,lead,unit,base,max,gross:row.gross.n,required,active,anchor,meeting,decisive,threshold,cap,rate,clause,rest,othersReady}
}
export type Pivot=NonNullable<ReturnType<typeof pivot>>
export function tryOpen(p:Pivot,n:number){
 const amount=+n.toFixed(6),total=+(p.base+amount).toFixed(6)
 const diff=+(total-p.threshold).toFixed(6)
 const rate=+(100*total/p.cap).toFixed(8)
 return {amount,total,diff,rate,enough:diff>=0,within:amount>=0&&amount<=p.max&&Number.isFinite(amount)}
}
export type Request=
 |{kind:'why'|'note'|'pause'|'resume'|'call'|'origin'|'detail'|'flow'}
 |{kind:'clarify',reason:string}
 |{kind:'test',value:number,words:string}
const numbers='(?:[0-9]+(?:[,，][0-9]{3})*(?:[.][0-9]+)?(?:[万千百亿])?|[零〇一二两三四五六七八九十百千万亿点]+)'
const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
export function direct(b:Book,p:Pivot,raw:string):Request|undefined{
 const text=raw.normalize('NFKC').replace(/\s/g,'')
 if(!text)return
 // An explicit reference to a different buyer, technology or sector must
 // reach the ordinary agent. Do not spend an unrelated number on this case.
 if(b.sectors.some(s=>s.id!==p.q.sid&&text.includes(s.name))||b.orgs.some(o=>o.id!==p.row.org.id&&o.id!==p.a.lead?.id&&(text.includes(o.name)||o.name.length>=3&&text.includes(o.name.slice(0,2))&&!o.name.startsWith(b.area.slice(0,2)))))return
 const hint=p.buyer.slice(0,2),actor=text.includes(hint)||text.includes(p.buyer)
 const compact=text.replace(/[，。！？,.?！“”～~!]/g,'')
 const clause=/(?:客户指定|指定供|长协|不能转|锁定|按纪要|代入|先按|按|假设|算算|试算|当作|如果|要是|就算|只有|只能|替换|改(?:成|为)|换(?:成|成了)|更正|说错|口误|补充|纪要|核对|能转|可转|能给|转得|回流|能接|能留|愿意|转回|转给|能有|能拿|确定|给到)/
 const excluded=/产能|新买家|新增|另有|再加|减掉|释放|目标改|上调|调低|别家|另外|需电|千伏|平方米|[％%]/
 const why=/(怎么(?:来|算|推|得|确)|哪里来|哪来的|哪儿来|算出|由来|为什么|为啥|凭什么|依据|门槛是多少|最低(?:要|得|多少)|起码|至少(?:转|得|多少|要)|多少(?:吨|件)?才够|差多少|够不够约谈|怎么算)/
 const amountText=text.match(new RegExp('('+numbers+')'+escape(p.unit),'g'))??[]
 if(why.test(text)&&/优先|先做|先看|先办|规划|目标|先抓|选包装/.test(text)&&!/门槛|约谈线/.test(text))return {kind:'origin'}
 if(why.test(text)&&!/(?:模拟|情景|试算|假设|换成|改成|可转|只能|实际能)/.test(text)&&!excluded.test(text)){
   const index=num(p.required,3).replaceAll(',','')
   const mentions=amountText.some(v=>asNumber(v.slice(0,-p.unit.length))===p.required)
   if(mentions||compact.includes(index)||/约谈线|过线|门槛|才够|至少|分界|这笔|这个数|差多少|最低|够不够约谈/.test(text)||/^(?:为什么|为啥|怎么算的|凭什么)$/.test(compact))return {kind:'why'}
 }
 const match=new RegExp('('+numbers+')'+escape(p.unit),'g')
 const values=Array.from(text.matchAll(match))
 if(!values.length){
   const simpler=new RegExp('(?:先按|假设|改成|改为|换成|只算|能转|只有|试算|算一下|如果)('+numbers+')(?:来算|重算|算|试试|呢|可以吗|怎么样|如何|的话|试算|吨吗)?$')
   const m=compact.match(simpler)
   if(m&&!excluded.test(text)){
     const period=differentPeriod(compact.slice(0,compact.indexOf(m[1])),compact.slice(compact.indexOf(m[1])+m[1].length),'未来一年',p.unit)
     if(period)return {kind:'clarify',reason:'先确认未来 12 个月的可转量，再和年产能比较。'}
     return {kind:'test',value:asNumber(m[1]),words:raw}
   }
 }
 if(values.length&&(!excluded.test(text))&&(clause.test(text)||actor||compact===amountText[0]||/^[\d,]+.{1,3}呢$/.test(compact))){
   // Corrections take precedence only when they specify one replacement.
   const last=values.at(-1)!
   const end=last.index!+last[0].length
   const before=text.slice(0,last.index),after=text.slice(end)
   if(/新增|另有|新意向|外地|额外|设计|每批耗/.test(before))return
   if(values.length>1&&!/(?:改为|改成|实际(?:只)?能转|更正为|应该是|(?:只|可|能|实际)转(?:回|来)?|其中|而是)[^，。；、,;]{0,6}$/.test(before))return {kind:'clarify',reason:'有几笔数量。请只填扣除指定采购后，未来一年能转给本地的量。'}
   if(/(?:锁定|指定|绑死|长协|不能转|转不动|不可转|转不了|外协总量|都给老供应商)[^\d，。；、,;]{0,4}$/.test(before)||/^(?:锁定|是指定|不能转|都给了|转不了|是外协总量)/.test(after))return {kind:'clarify',reason:'这笔数量可能包含指定采购。请核对可自由转给本地的部分。'}
   const scope=differentPeriod(before,after,'未来一年',p.unit)
   if(scope)return {kind:'clarify',reason:'这说的是'+scope.period+'数量。要与年产能比较，还需要未来 12 个月的可转量。'}
   if(/[-负]$/.test(before))return {kind:'clarify',reason:'可转量不能取负数。请核对纪要里的实际数量。'}
   const value=asNumber(last[1])
   if(Number.isFinite(value))return {kind:'test',value,words:raw}
 }
 if(/先别(?:回访|打|联系)|不(?:要|用)(?:回访|联系|打电话)|不用问/.test(text))return {kind:'clarify',reason:'这次先不回访。填入可转量，就能按新条件试算。'}
 if(/^(先|请|就|可以|帮我|梦泽|现在|麻烦|那|好|行|直接|你|让|替我|委托)?(恢复约谈|恢复安排|照常约谈|继续约谈|恢复跟进)/.test(compact)&&p.active?.status==='paused')return {kind:'resume'}
 if(/暂缓|先不约|先别约|不急着约|暂停|先不去|先放一放|暂时不见|暂时不谈|推迟约谈/.test(text)&&p.active&&!/要不要|该不该|会不会|是不是/.test(text))return {kind:'pause'}
 if(!why.test(text)&&!/[?？]|能不能|是否|如果|假如|怎么问|问什么|谁来|谁在|谁负责|结果|记录|回放|纪要|了吗/.test(text)&&/(?:打(?:个|通)?电话|(?:请|来|先|要|你|帮我|现在|就|^|让梦泽|直接|再|可以)(?:帮我)?(?:回访|联系|核实|问问|问一下|问清|打给)|让.{0,7}去问|回访一下)/.test(text))return {kind:'call'}
 if(/我有.*(?:纪要|记录|新情况|补充)|先试算|改一下|纠正一下|补记|录入/.test(text))return {kind:'note'}
 if(/流空间|看(?:看)?地图|帮我找城市|去哪(?:里)?找|看城际联系|看流向/.test(text)&&!/依据|为什么|对比|有多少|强度|指标/.test(text))return {kind:'flow'}
 if(/查(?:看)?(?:原|当前)?研判|继续研判|看会商|回到项目|接着研判/.test(text))return {kind:'detail'}
}

/** Reuse the consultation parser so a fraction of customer-designated orders
 * gets the same meaning in the full analysis and on the active work surface. */
export function releaseTrial(b:Book,p:Pivot,raw:string){
 if(!p.row.bound.n||p.row.open.n==null)return
 const text=raw.normalize('NFKC').trim()
 if(!/放开|释放|解锁|解除|松绑|放行|取消指定|改由本地做/.test(text))return
 if(/电力|厂房|面积|产能|配电|电量|设备|机时|平方米|千伏|上个月|[每单]月|去年|这批|已经|已(?:放开|同意|解除|释放)|凭证|同意了|不愿|拒绝|不能|不肯|暂不|没法/.test(text))return
 if(b.orgs.some(o=>o.id!==p.row.org.id&&o.kind==='本地企业'&&text.includes(o.name.slice(0,2))))return
 const plan:Plan={sid:p.q.sid,intent:p.q.plan.intent,tools:[]}
 readAssumptions(b,p.a.s,text,plan,p.row.org)
 if(plan.org!==p.row.org.id||plan.open==null||plan.periodNote||plan.transfers||plan.supplement||plan.gate!=null||plan.capacity!=null)return
 if(plan.open<p.row.open.n||plan.open>p.gross)return
 return plan.open
}
export function designatedOrders(p:Pivot,requested:number){
 const covered=tryOpen(p,requested)
 const shift=Math.max(0,+(requested-p.max).toFixed(6))
 const short=+Math.max(0,p.required-p.max).toFixed(6)
 return {covered,shift,short,possible:p.gross>=p.required,within:requested>=0&&requested<=p.gross&&Number.isFinite(requested)}
}
