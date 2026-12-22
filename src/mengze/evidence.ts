import { assess } from '../../shared/analysis.ts'
import { asNumber } from '../../shared/extract.ts'
import { differentPeriod } from '../../shared/period.ts'
import { num } from '../../shared/format.ts'
import { key } from './types.ts'
import type { Book, Evidence, Frame, Thread, Submission } from './types.ts'

const amount=/([0-9]+(?:[,，][0-9]{3})*(?:\.\d+)?(?:[万千百亿])?|[零〇一二两三四五六七八九十百千万亿点]+)\s*(吨|件)/g
const yearly=/未来\s*(?:12|十二)\s*个?月|年内|全年|一年|明年|年可转|下一年度|下年度|按年|年度口径|年量|年合计/
const transferable=/可(?:以)?(?:自由|自主)?转|能(?:够)?(?:自由|自主)?转|本地可|转回|交给本地|转给本地|自主采购|能给本地|本地比价|可交给/
// Supplier qualification, purchase allocation and actual delivery are three
// separate events. A delivery still in progress cannot undo a confirmed award.
function deal(text:string,named:boolean){
  const v=text.replace(/\s+/g,'')
  const negative=/(?:还没|没有|没|尚未|未|暂未|并未|待|不|无法|不能|需|有待|还需|尚需|有待重新|并不)(?:能|曾|够|正常)?(?:通过|具备|取得|达到|完成|满足|审核|获批|放行|准入|审完|批准|过审|过关)|(?:大货|准入|审核|交付条件|认证).{0,8}(?:不通过|不合格|被拒|没过|不满足|待核|待审|仍在审|未过|还在审|审核中|审批中|待定)|没有大货资质|只有打样|仅能打样|还在走.{0,3}审核/.test(v)
  const notBuyer=/(?:采购方|买方|买家|客户|需方|下游|需求方).{0,7}(?:没|未|还没|不|拒绝|待|需要|尚待|暂缓|没有).{0,5}(?:认|批|分配|同意|下单|指定|决定)|(?:尚未|没有|没|并未|未能|不|拒绝|待)(?:获得|经)?(?:采购方|买方|买家|客户).{0,4}(?:同意|确认|批准)|(?:未|没有|待|不)确认分配|撤销|取消分配|尚未分配|一厢情愿/.test(v)
  const accepted=/(?:已(?:经)?|实际|完成|确认)(?:全部|完成|正式|首批|当月|货物)?(?:签收|交货|收货|验收合格|验收通过|交付(?!条件|资质|要求|能力|时间|周期|日期|计划|资格|验收标准))|(?:货物|订单|大货|批量)(?:已)?(?:收讫|交付完毕|验收通过)|有签收单/.test(v)&&!/(?:还没|尚未|未|待|没有|不|只差).{0,3}(?:实际)?(?:交货|签收|收货|交付|验收)|没有.{0,6}签收/.test(v)
  const qualified=/大货[^，,。；;]{0,14}(?:通过|合格|放行|已批|满足|已过|准入完成|无障碍|获批|拿到)|(?:供应商审核|大货审核|大货准入|准入|交付条件|量产认证|大货资质|批量交付资质)[^，,。；;]{0,6}(?:通过|已过|满足|完成|齐备|齐全|已核|达标|没问题|具备)|具备.{0,7}(?:量产|批量交付|大货)|(?:已通过|已满足|通过了|通过|符合|满足|完成).{0,8}(?:大货|供应商审核|批量交付|交付条件)|审核已通过|已下单|正式订单|已签合同/.test(v)
  const buyer=/(?:买方|采购方|需求方|客户|下游|买家|需方)[^。；;]{0,23}(?:确认|已分|同意|核准|划给|改由|分配|安排|下单|签约)|(?:订单|合同)已签/.test(v)||named&&/(已确认|确认分配|已下单|已分配|确认给|正式分给|锁单)/.test(v)
  const specific=/其中|这批|原有|同一|原订单|同年|这笔|本批|上述|已计入|同批|这部分|原来|订单池|从.{0,9}中|分流|分担|分配|划给|转给|改配/.test(v)&&!/另外一批|新增订单|不在.{0,6}订单池|不含在|额外新增|不同年度|不重叠|其他年度/.test(v)
  const committed=/(?:分流|分配|划给|改配|转给|交给|下单|已签|安排给|改由|确认分担|锁单|确认.{0,10}承接|订单移交)/.test(v)
  const clearance=(qualified||accepted)&&!negative
  const buyerConfirmed=buyer&&!notBuyer&&committed
  return {accepted,clearance,buyerConfirmed,specific,negative,notBuyer}
}
export const hypothetical=(s:string)=>/假设|如果|假如|要是|试算|情景|设想|先按|假定|模拟一下|测一测|会怎样|能过线吗|够不够|能否过|能达标吗/.test(s)
export const pauseCall=(s:string)=>/(?:别|不要|先不|不许|暂时?不|不用|取消|暂停|无需|停止|先停|不必|免)[^。！？\n]{0,9}(?:电话|回访|拨|访谈|联系|打给|外呼|接通)|先挂|挂断|终止通话/.test(s)

export function subjects(b:Book,text:string){
  return b.orgs.filter(o=>text.includes(o.name)||(o.name.length>=4&&o.kind!=='产业部门'&&o.kind!=='园区'&&text.includes(o.name.slice(0,2))))
    .sort((a,z)=>text.indexOf(a.name.slice(0,2))-text.indexOf(z.name.slice(0,2)))
}
export function dataFor(history:Evidence[],thread:string,sid:string){
  return history.filter(r=>r.sid===sid&&(r.approved||thread===r.session))
}
export function readEvidence(b:Book,t:Thread,req:Submission,sid:string,prior:Evidence[]){
  const a=assess(b,sid),unit=a.s.unit
  const sources=req.docs?.length?req.docs.map(d=>({title:d.name,body:d.text})):[{title:req.simulation?'模拟回访摘录':'负责人补充',body:req.text}]
  const results:Evidence[]=[]
  const add=(src:string,text:string,kind:Evidence['kind'],scope:string,value?:number,org?:string,invalidates?:string)=>{
    if(results.some(r=>r.text===text&&r.kind===kind&&r.value===value&&r.org===org))return
    const record:Evidence={id:key(),sid,org,kind,text,source:src,scope,value,unit:value!=null?unit:undefined,timestamp:Date.now(),session:t.id,invalidates,simulation:req.simulation}
    results.push(record)
  }
  const implicit=t.memo.sid===sid?t.memo.buyer??(t.memo.project?a.rows.find(r=>r.estimated||r.missing)?.org.id:undefined):undefined
  for(const {title,body} of sources){
    const base=body.normalize('NFKC').replace(/(?<=\d)[,，](?=\d{3}(?!\d))/g,'').trim()
    let subject=subjects(b,base).find(o=>a.rows.some(r=>r.org.id===o.id))?.id
    const providers=a.providers.filter(o=>base.includes(o.name.slice(0,2)))
    const isReceipt=/回执|分流|分担|分配|改配|转给|下单|打样成功|打样通过|大货|试样|试单|签收|供方|供应商审核|接单|能接|承接|接走|锁单|空余产能|闲置产能|验收|交货|采购方已/.test(base)
    const {accepted,clearance,buyerConfirmed,specific,negative,notBuyer}=deal(base,!!subject)
    const canDeduct=buyerConfirmed&&clearance&&specific&&!req.simulation
    const disputed=/只是|说错|其实是|刚才.{1,8}是|写的是|口误|更正|上条|前面|并非|改成|修正/.test(base)
    const hasAnnual=yearly.test(base)
    const before=results.length
    let anyAllocation=false
    for(const sentence of base.split(/[。\n；;]+/).filter(Boolean)){
      const persons=subjects(b,sentence).filter(o=>a.rows.some(r=>r.org.id===o.id))
      if(persons.length)subject=persons[0].id
      const bits=Array.from(sentence.matchAll(amount))
      for(const [i,hit] of bits.entries()){
        const n=asNumber(hit[1])
        if(hit[2]!==unit||!Number.isFinite(n)||n>1e9)continue
        const previous=bits[i-1]
        const left=sentence.slice(previous?previous.index!+previous[0].length:0,hit.index)
        const right=sentence.slice(hit.index!+hit[0].length,bits[i+1]?.index)
        const clause=left.split(/[,，、]/).at(-1)??''
        const tail=right.split(/[,，、]/)[0]
        const whole=clause+'#'+tail
        const actor=subjects(b,left).filter(o=>a.rows.some(r=>r.org.id===o.id)).at(-1)
        if(actor)subject=actor.id
        const buyer=subject??implicit
        if(/不(?:是|到)|没有|超过|不到|多于|高于|少于|至少|上限|大约还差|还差|门槛|指定了?|锁定|减去|基数|设计年产|总产能|^[+-]$/u.test(clause.slice(-3))&&!/扣.{0,6}(指定|锁定).{0,5}后/.test(clause))continue
        if(/^(?:复核|是错的|说错|不准确|不对|不算|属于指定|已指定|为指定)/.test(tail))continue
        const period=differentPeriod(left,tail,'未来一年',unit,n)
        const quote=sentence.trim()
        const gross=/(?:总外协|外协|委外|外包|采购总量)/.test(whole)&&!transferable.test(whole)
        const replace=disputed?prior.findLast(r=>r.kind==='年度可转'&&r.org===buyer&&r.value===n&&r.session===t.id&&!r.approved)?.id:undefined
        if(period||gross){
          add(title,quote,gross?'外协总量':'期间数量',period?.phrase??'外协总量',n,buyer,replace)
          continue
        }
        // “能转给本地” is buyer demand. Only a directed and awarded
        // purchase is a diversion, even when both use the verb 转给.
        const annualIntent=(yearly.test(left+tail)||hasAnnual&&bits.length===1)&&transferable.test(whole)
          &&!/(?:已|实际|确定|确认|正式)(?:经)?(?:分配|划给|转给|交给|下单|签约|承接)|分配给|分给|改由|分流|分担|大货|签收|供应商/.test(whole)
          &&!providers.some(p=>whole.includes(p.name.slice(0,2)))
        if(!annualIntent&&isReceipt&&(/承接|分流|已接|分担|转给|改配|分配|接单|拿走|接走|供应|余量|产能|打样|大货|承诺|已签收|已交付|划给|下单|其中|签收|交付|分给|能接/.test(whole)||bits.length===1&&providers.length>0&&!transferable.test(whole))){
          const kind=canDeduct?(accepted?'交付回执':'买方分配'):'供应意向'
          const ref=base.match(/(?:批号|订单编号|合同号|回执编号|单号)[：:\s#]*([A-Za-z\d_-]{2,28})/)?.[1]
          const scope=canDeduct?(accepted?'本批分配及实际交付':'同一订单池内买方确认 · 待交付'):notBuyer?'买方未确认分配':negative?'大货准入未完成':!buyerConfirmed?'缺买方明确分配':!specific?'需核对所属订单池':'缺大货准入依据'
          const reverse=!canDeduct&&(disputed||/撤销|取消分配|撤回/.test(base))?prior.findLast(r=>
            ['买方分配','交付回执'].includes(r.kind)&&(!subject||r.org===subject)&&r.value===n&&(!ref||ref===r.batch))?.id:undefined
          add(title,base,kind,scope,n,subject??providers[0]?.id??a.provider?.id,reverse)
          Object.assign(results.at(-1)!,{clearance,buyerConfirmed,accepted,provider:providers[0]?.id??a.provider?.id,batch:ref})
          anyAllocation=true
          continue
        }
        if(/设计产能|新线年产|约谈线|门槛量|差额|尚缺|缺口|产能为/.test(whole)||/^[？?吗]|得出|怎么算/.test(tail))continue
        const blocked=/(?:尚未|没有|还没|未)(?:剔除|扣除|扣掉)|含指定|含品牌|包括指定|不能转|不可转|含锁定|客户指定的量|不确定/.test(base)
        const clearScope=(yearly.test(left+tail)||hasAnnual&&bits.length===1)&&(transferable.test(base)||!!t.memo.project||/已扣|扣掉|扣除|指定采购已/.test(base))&&!blocked
        add(title,quote,clearScope&&buyer?'年度可转':'待核口径',blocked?'未扣清指定采购':!buyer?'缺买方主体':clearScope?'未来一年 · 可转本地意向':'缺全年可转口径',n,buyer)
      }
    }
    if(isReceipt&&!anyAllocation&&results.length===before){
      add(title,base,/打样|试样|样品|试单/.test(base)?'打样结果':'联系记录',negative?'大货审核待完成':'需核对大货与买方分配',undefined,subject??providers[0]?.id??a.provider?.id)
      const batch=base.match(/([\d零一二三四五六七八九十两]+)\s*批/)
      const days=base.match(/(?:平均|用时|交期|共用|压到|缩短到|合计|仅用)?\s*([\d.零一二三四五六七八九十两点]+)\s*天/)
      Object.assign(results.at(-1)!,{clearance,buyerConfirmed,accepted,batches:batch?asNumber(batch[1]):undefined,
        days:days?asNumber(days[1]):undefined,passed:/成功|合格|通过|验收完成|验收达标/.test(base)&&!/不合格|未达标|打样没通过|样品未通过|验收失败/.test(base)})
    }
    if(req.docs?.length&&results.length===before)add(title,base,'资料摘录','待核对原文',undefined,subject??subjects(b,base)[0]?.id)
  }
  return results
}

export function estimate(b:Book,frame:Frame){
  const {sid,records,trial}=frame
  const a=assess(b,sid,trial)
  const excluded=new Set(records.flatMap(r=>r.invalidates?[r.invalidates]:[]))
  const rows=a.rows.map(r=>{
    const row=records.findLast(n=>n.kind==='年度可转'&&n.org===r.org.id&&!n.simulation&&!excluded.has(n.id))
    const override=trial?.transfers?.[r.org.id]??(trial?.org===r.org.id?trial.open:undefined)
    const value=override??row?.value??(r.estimated||r.missing?undefined:r.amount)
    return {...r,value,original:r.open.n,record:row,confirmed:r.isVerified&&!row&&override==null,test:override!=null}
  })
  const verified=rows.reduce((n,r)=>n+(r.confirmed?r.value??0:0),0)
  const pool=rows.reduce((n,r)=>n+(r.value??0),0)+(trial?.supplement??0)
  // One cumulative number per buyer. Named batches are additive only when
  // distinct. A later cumulative statement replaces the preceding batches.
  const split=new Map<string,Evidence>()
  const entries=records.filter(r=>!r.simulation&&!excluded.has(r.id)&&(r.kind==='买方分配'||r.kind==='交付回执'))
  for(const r of entries){
    const owner=rows.find(v=>v.org.id===r.org)?.org.id??'pool'
    if(!r.batch){
      for(const k of split.keys())if(k.startsWith(owner+'/')||owner==='pool'||k.startsWith('pool/'))split.delete(k)
    }else if(split.has(owner+'/total'))split.delete(owner+'/total')
    split.set(owner+'/'+(r.batch||'total'),r)
  }
  const allocation=entries.at(-1)
  const allocated=new Map<string,number>()
  for(const [ref,r] of split){
    const buyer=ref.split('/')[0]
    allocated.set(buyer,(allocated.get(buyer)??0)+(r.value??0))
  }
  const knownTotal=Array.from(allocated.values()).reduce((sum,n)=>sum+n,0)
  const proposed=frame.allocated??knownTotal
  if(frame.allocated!=null&&proposed!==knownTotal){allocated.clear();allocated.set('pool',proposed)}
  const conflict=proposed>pool||proposed<0||rows.some(r=>(allocated.get(r.org.id)??0)>(r.value??0))
  const assigned=conflict?0:proposed
  if(conflict)allocated.clear()
  const fixedShare=rows.reduce((n,r)=>n+(r.confirmed?(r.value??0)-(allocated.get(r.org.id)??0):0),0)
  const firmRemaining=Math.max(0,fixedShare-(allocated.get('pool')??0))
  const remaining=+(pool-assigned).toFixed(5)
  const delta=+(remaining-(a.threshold??0)).toFixed(5)
  const cover=a.cap?+(remaining*100/a.cap).toFixed(2):0
  const unknown=rows.find(r=>r.value==null)
  const what=a.s.unit, target=num(a.threshold)+' '+what, scenario=!!trial
  const clearance=delta>=0&&!a.blocked.length&&!a.unclear&&!conflict&&a.threshold!=null
  const judgement=conflict?'核对分流口径':a.blocked.length?'先补承载缺口':a.threshold==null?'缺少约谈条件':delta<0?(unknown?'先补可转数量':'暂缓整线约谈'):a.unclear?'核实承载条件':'值得初谈'
  const residual=delta===0?'正好达到约谈线':delta<0?'距约谈线还差 '+num(-delta)+' '+what:'高出约谈线 '+num(delta)+' '+what
  const note=(scenario?'按试算，':'')+a.lead?.name+'的'+a.s.line+'，'+judgement+'。'+(a.blocked.length?a.support+'。':'')+
    '项目方的约谈线为 '+num(a.cap)+' × '+num(a.rate)+'% = '+target+'。'+
    (assigned?'可转意向 '+num(pool)+' '+what+'，扣除买方已分配 '+num(assigned)+' '+what+'，剩余 ':'目前可计 '+ '')+num(remaining)+' '+what+'，'+residual+'。'+
    (unknown?unknown.org.name+'尚缺全年可转量，历史外协总量不能直接计入。':conflict?'回执超出对应订单池，先不扣减。':clearance?'仅达到约谈条件，还要核对订单承诺和交付资质。':'建议先匹配存量能力，再谈新线规模。')
  return {a,rows,verified,pool,assigned,remaining,delta,cover,unknown,clearance,conflict,judgement,residual,note,allocation,allocated,firmRemaining}
}
export type Order=ReturnType<typeof estimate>
