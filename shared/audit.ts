import type { Book,Plan } from './types.ts'
import { currentFacts, expired, label } from './format.ts'
import { actualCase } from './lookback.ts'
import { adjustedCounty } from './study-question.ts'
import { assess } from './analysis.ts'

const digits=(text:string)=>text.normalize('NFKC').replace(/(?<=\d),(?=\d{3}(?!\d))/g,'').replace(/\s/g,'')
// A deliberately small consistency check. It does not certify the rest of a
// free-form response. On disagreement, show the original tool calculation.
export function reviewAnswer(b:Book,p:Plan,raw:string){
  const text=digits(raw)
  if(p.supplement){
    if(!/待核|需核|核实|确认|核对|假设|仍需|若属实|尚未/.test(text))return '新增意向未说明核实条件'
    if(/(?:建议|立刻|应当|马上|下一步|直接|现在|尽快|先行|同步|立即)[，,。]?(?:先|直接|可以|应|仍|就|尽快|应当|立即|安排|可|马上){0,4}(?:预约|约见|重启约谈|发出邀请|启动约谈|安排面谈)/.test(text))return '新买家尚未核实'
  }
  if(p.intent==='study'){
    const base=assess(b,p.sid).study
    const result=adjustedCounty(base.data,p)
    if(result.kind!==base.kind&&/(?:核查|调查|调研|验证|排查|追问)(?:重点|方向|对象|优先级)(?:仍然|仍旧|依然|并|暂|都)?(?:不变|不需要变|未变|没有变化|没有改变|不会改变|保持不变|完全一致|未改变|不调整|无需调整|不改变|未发生变化)|(?:核查|调查)方向仍先查/.test(text))return '调查方向与分型变化不一致'
    if(result.kind!==base.kind&&/(?:分型|类型|初判|定性|判断)(?:和|与)?(?:调查方向|核查方向|结论)?(?:都|也|均)?(?:不变|不会改变|没变|未变)/.test(text)&&!/(?:原档案|原样本|本地记录|原来|此前|原有记录|原有档案|原判断)/.test(text))return '试算改变了县域分型'
    if(result.kind!=='待定'&&!text.includes(result.kind))return '县域结论与计算结果不一致'
    if(result.kind==='待定'&&!/待定|待补|缺少|不足|无法判断|还缺/.test(text))return '县域数据不足'
    for(const match of text.matchAll(/(?:本县|本地|现有证据|按此计算|按此试算|本次试算|县域初判|据此判|判定|现状|初步判定|归类)(?:是|为|属|属于|应属|仍是|应为|应判为|判为|转为|要归为|判定为){0,3}(共生型|依附型|过流型|衰退型)/g)){
      if(match[1]!==result.kind&&(!p.countyTrial||match[1]!==base.kind))return '分型分支不一致'
    }
    return
  }
  const group=p.compare??[p.sid]
  const sectors=b.sectors.filter(s=>group.includes(s.id))
  const facts=currentFacts(b.facts.filter(f=>group.includes(f.sid)))
  const old=facts.filter(f=>expired(f))
  for(const sentence of text.split(/[。！？\n；;!?]/)){
    if(!/(已过期|已失效|过了有效期|超出有效期|不在有效期|超过记录有效期|已经过期|记录过期)/.test(sentence))continue
    if(!old.length)return '本次材料中没有过期项'
    for(const org of b.orgs.filter(o=>group.includes(o.sid))){
      const name=digits(org.name)
      const scope=facts.filter(f=>f.org===org.id)
      if(!sentence.includes(name))continue
      const previous=scope.filter(f=>expired(f))
      const active=scope.filter(f=>!expired(f)&&f.trust!=='inferred')
      const sector=sectors.find(s=>s.id===org.sid)
      const identified=previous.some(f=>sentence.includes(digits(f.scope))||sentence.includes(label(f.metric,sector))||String(f.value).length>3&&sentence.includes(digits(String(f.value))))
      for(const f of active){
        if(typeof f.value!=='number'||previous.some(x=>x.value===f.value))continue
        const n=String(f.value).replace('.','\\.')
        const phrase=new RegExp('(?:^|[^0-9])'+n+'(?![.0-9])[^,，。]{0,12}(?:过期|失效)|(?:过期|失效)[^,，。]{0,11}'+n+'(?![.0-9])')
        if(phrase.test(sentence))return '把有效数字列作过期'
      }
      if(!identified&&active.length&&previous.length)return '过期项未指明范围'
      if(!previous.length&&old.every(f=>!sentence.includes(digits(f.scope))))return '过期范围无法对应'
    }
  }
  if(group.length===1){
    const a=assess(b,p.sid,p),base=assess(b,p.sid)
    const orders=a.purchase?.orders
    if(orders&&orders.count>1&&orders.start>0){
      const amount=String(orders.sum).replace('.','\\.')+a.s.unit.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
      const single=new RegExp('(?:^|[^0-9])'+amount+'[^。！？]{0,59}(?:属|是|为|共计)(?:一笔|单笔)已?签收|单笔(?:已签收|签收|下单|采购)(?:量|为|共|合计|达|了){0,2}'+amount+'|'+amount+'(?:订单|大货)?(?:都已|全部|均已|已全部|完全)(?:已)?签收')
      if(single.test(text))return '多笔采购合计被当作单笔或全部已签收'
    }
    const allowed=[a.load,a.rate,base.load,base.rate].filter(v=>v!=null)
    const historical=p.tools.includes('回查历次研判')?b.inquiries.filter(i=>i.sid===p.sid&&actualCase(i)).flatMap(i=>i.versions.slice(0,-1).map(v=>v.load)).filter(n=>n!=null):[]
    for(const found of text.matchAll(/(?:订单覆盖率|覆盖设计产能的?|产能覆盖率)(?:为|是|达|约|仅|只有|约为|达到|仅为|可达|将达|接近){0,2}(\d+(?:\.\d+)?)%/g)){
      if(historical.length&&/(?:回访前|当初|最早|最初|原[先来估判]?|起初|此前|之前|原计划|一开始|上次|当时)[^。！？\n]{0,36}$/.test(text.slice(0,found.index))&&historical.some(x=>Math.abs(x-Number(found[1]))<=.51))continue
      if(allowed.length&&allowed.every(x=>Math.abs(x-Number(found[1]))>.51))return '覆盖率与原始计算不一致'
    }
    for(const item of text.matchAll(/(?:可用电力|用电|电力|配电)(?:还缺|差|缺口为?|缺|不足|尚缺|还差|短缺)(\d+(?:\.\d+)?)(?:kva|千伏安)/gi)){
      const n=Number(item[1])
      if([a.resources[0],base.resources[0]].every(r=>r.rest!=null&&Math.abs(r.rest+n)>.01))return '电力缺口不符'
    }
  }
  return undefined
}
