import {differentPeriod,periodCorrection,type DifferentPeriod} from './period.ts'
import type { Book, Dialogue, Draft, Industry, Metric } from './types.ts'
import { currentFacts, expired, isText, today, validNumber } from './format.ts'

export type Snippet={metric:Metric,value:number|string,quote:string}
const chineseNumbers:Record<string,number>={'零':0,'〇':0,'一':1,'二':2,'两':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9}
const orders:Record<string,number>={'十':10,'百':100,'千':1000,'万':10000,'亿':1e8}
export function asNumber(token:string){
  const raw=token.trim().replace(/[ \t]+(?=[万千百亿]$)/g,'').replace(/[,，\s](?=\d{3}(?!\d))/g,'').replace(/点/,'御')
  if(!raw)return NaN
  if(/^\d+(?:\.\d+)?[万千百亿]?$/.test(raw))return parseFloat(raw)*(orders[raw.at(-1)!]??1)
  if(!/^[零〇一二两三四五六七八九十百千万亿御]+$/.test(raw))return NaN
  const [body,decimal]=raw.split('御')
  if(!/[十百千万亿]/.test(body))return Number([...body].map(x=>chineseNumbers[x]).join('')+(decimal?'.'+[...decimal].map(x=>chineseNumbers[x]).join(''):''))
  let total=0,partial=0,digit=0
  for(const char of body){
    if(Object.hasOwn(chineseNumbers,char)){digit=chineseNumbers[char];continue}
    const v=orders[char]
    if(v>=1e4){total+=(partial+digit||1)*v;partial=0}
    else partial+=(digit||1)*v
    digit=0
  }
  // Spoken shorthand, e.g. 一千八 / 一千零八. The explicit 零 matters.
  if(!decimal&&/[百千万][一二两三四五六七八九]$/.test(body))digit*=orders[body.at(-2)!]/10
  return total+partial+digit+(decimal?Number('0.'+[...decimal].map(x=>chineseNumbers[x]).join('')):0)
}
const numberPattern='(?:[0-9]+(?:[,，][0-9]{3})*(?:[.][0-9]+)?(?:[ \\t]*[万千百亿])?|[零〇一二两三四五六七八九十百千万亿点]+)'
export function takeNotes(body:string,sector:Industry,asked='',outside?:(p:DifferentPeriod)=>void):Snippet[]{
  const found=new Map<Metric,Snippet>()
  const put=(m:Metric,n:number,quote:string)=>{
    if(validNumber(m,n)&&!found.has(m))found.set(m,{metric:m,value:n,quote})
  }
  const amount=sector.unit.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
  const units=['天','日','周','个星期','星期','小时','平方米','平米','㎡','kVA','千伏安','%','％',amount,'吨','件','万元','亿元']
  const re=new RegExp('('+numberPattern+')\\s*('+[...new Set(units)].join('|')+')','gi')
  for(const line of body.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)){
    const hits=[...line.matchAll(re)]
    for(const [i,hit] of hits.entries()){
      const u=hit[2],n=asNumber(hit[1])*(/周|星期/.test(u)?7:1)
      const start=hit.index!,end=start+hit[0].length
      const prev=hits[i-1],next=hits[i+1]
      const left=line.slice(prev?prev.index!+prev[0].length:0,start)
      const right=line.slice(end,next?next.index:undefined)
      const clause=left.split(/[，,。！；、]/).at(-1)??''
      const tail=right.split(/[，,。！；、]/)[0]
      const around=clause+'#'+tail
      const quote=line.slice(Math.max(0,start-85),end+80)
      if(/(?:不是|没说|未必有|没到|不到|超过|不确定.*能|可能有|不一定能转|按错了)\s*$/.test(clause)||/还得确认|不确定|没有定|还没定|不作数|要再核实|不一定|得再核实|说错了|算错了/.test(tail))continue
      if(/或许|假设|可能会|要是能|如果能|不能保证|不敢承诺|不能确认|还说不准/.test(clause)&&!/(希望|目标|期望|想要)/.test(clause))continue
      if(/^[到至~～—-]/.test(tail)||/([0-9零一二两三四五六七八九十百千万]|吨|天|件)[至到~～—-]\s*$/.test(clause))continue
      if(u===sector.unit){
        const p=differentPeriod(line.slice(0,start),tail,asked,sector.unit,n)
        if(p&&!(p.kind==='past'&&/外协|委外|总量/.test(around)&&!/能转|可转|客户指定|转回/.test(around))){
          outside?.(p)
          continue
        }
        if(n===1&&/^(?:也|都)(?:转不了|不能转|给不了|没法|没有|不行)/.test(tail))continue
        if(/指定|锁定|不动|锁死|锁住|动不了|不能转|转不[了回]|不能动|必须给|得给|绑在|定点|固定供[货应]|不允许[更替调换]|不[让能]换|得[用给找].*原厂|必须留在|客户要求.*原厂|外地原厂|不能改|没法[转动]/.test(around)&&!/扣除.*后|扣掉.*后/.test(around))put('bound',n,quote)
        else if(/年产|新线|产能|设计/.test(around))put('capacity',n,quote)
        else if(/能转|可转|能放|本地|转回|能给|自主|只有|能动|能拿|能挪|可调|我们自己|只剩|最多|可以转|可做|自由|可自|可以给|自有品牌|自有订单|能改|咱们决定|自行采购|自己定|转过来|能做主/.test(around))put('open',n,quote)
        else if(/外协|年委外|总共|总量|委外/.test(around))put('gross',n,quote)
        else if(/可转|能转|转回|本地|能做/.test(left))put('open',n,quote)
        else if(i===0&&hits.length===1&&/外协/.test(line))put('gross',n,quote)
        else if(i===0&&/转[回到给]|能转|可转|转单|给本地/.test(asked)&&!/(另外|其余|剩下|客户|预估|签单)/.test(around))put('open',n,quote)
        else if(i===0&&/多少.*指定|指定.*多少/.test(asked))put('bound',n,quote)
      }else if(/天|日|周|星期/.test(u)){
        if(/建设|新建|建成|投产|达产/.test(around))put('newDays',n,quote)
        else if(/技改|改造/.test(around))put('retrofitDays',n,quote)
        else if(/准备期|试点启动/.test(around))put('trialDays',n,quote)
        else if(/现在|目前|当前|平均|已经/.test(clause)&&!/希望|目标|最好|想|要是|要求|期望|计划/.test(clause))put('lead',n,quote)
        else if(/希望|期望|最好|目标|要求|想|尽量|得在|压到|压缩到|要是|必须|缩短到|最晚|需要在|能在|控制在|缩到|愿望|降到|争取|赶在|最多等/.test(clause)||!/目前|现在|当前|平均|已经/.test(clause)&&(/以内|^内|就能|才能赶上|最好|能行|最合适|比较理想/.test(tail)||/希望几天|期望|目标几天/.test(asked)&&hits.length===1&&!/目前|现在|平均|还得等/.test(around)))put('goal',n,quote)
        else if(/现在|目前|平均|等|交期|打样|交付|入库|首检|周期|通常|过去|从前|要花|一直|要用/.test(line)||/目前一般要等|目前要几天/.test(asked))put('lead',n,quote)
      }else if(/平方米|平米|㎡|kva|千伏安/i.test(u)){
        const power=/kva|千伏安/i.test(u)
        if(/申请|增容|待批|未批复|没批|还没到位|预计|争取|有望|暂未|待确认|没确认|需核实|缺口|还差/.test(around))continue
        const need=/项目需要|需求|所需|得用|需用|项目需|要用|需要|需配|需租|得租|项目.*至少/.test(clause)
        put(power?(need?'needPower':'power'):(need?'needSpace':'space'),n,quote)
      }else if(u==='小时'&&/每批|一批|每单/.test(around))put('batchHours',n,quote)
      else if(u==='小时'&&/空闲|空档|机时|空余|闲置/.test(line))put('slots',n,quote)
      else if(u==='万元'&&/试单|试点/.test(line))put('trialCost',n,quote)
      else if(/[%％]/.test(u)){
        if(/配套/.test(around))put(/上期|去年|此前/.test(around)?'shareBefore':'share',n,quote)
        else if(/投产/.test(around))put('operating',n,quote)
        else if(/使用率|利用率|出租率/.test(around))put('occupancy',n,quote)
        else if(/门槛|最低|覆盖|至少/.test(around))put('gate',n,quote)
      }else if(u==='亿元'&&/产值/.test(line))put(/上期|去年|此前/.test(around)?'outputBefore':'output',n,quote)
    }
    if(!found.has('goal')&&/(希望|最好|要求|控制在|压到).{0,5}(一周|一个星期)/.test(line))put('goal',7,line.slice(0,160))
    if(!found.has('open')&&!differentPeriod(line,'',asked,sector.unit)&&/全都不能转|一[吨件笔单]也[转给挪]不了|一[吨件笔单]都[不没]|没有能转的|没有可转单|没有可以转|没有能给本地|一时转不了|暂时没法转|目前不能转|都不能转|目前没法转|全部.*指定.*不能动/.test(line))put('open',0,line.slice(0,200))
  }
  return [...found.values()]
}
export function interviewNotes(lines:Dialogue[],s:Industry){
  return interviewLedger(lines,s).notes
}
export function interviewLedger(lines:Dialogue[],s:Industry){
  let other:DifferentPeriod|undefined
  const result=new Map<Metric,Snippet>()
  let asked=''
  for(const l of lines){
    if(l.cut)continue
    if(l.speaker==='officer'){asked=l.text;continue}
    // A post-trial conversation about bulk orders has its own scope. Even a
    // clear number here cannot stand in for an annual plan or a sample lead.
    if(/大货|后续采购|试单后.*下单|打样后.*下单/.test(asked)&&!/全年|年可转|一年里|年外协/.test(asked)){
      const quote=l.text.trim().slice(0,650)
      if(quote)result.set('bulk',{metric:'bulk',value:quote,quote})
      continue
    }
    let outside:DifferentPeriod|undefined
    const parsed=takeNotes(l.text,s,asked,p=>outside??=p)
    if(periodCorrection(l.text)&&!parsed.some(f=>f.metric==='open')){
      const correction=outside??differentPeriod(l.text,'',asked,s.unit)
      if(correction&&result.has('open')&&!/交样|打样|用电|目标|交期/.test(l.text)){
        const previous=result.get('open')!
        outside={...correction,volume:correction.volume??Number(previous.value)}
        result.delete('open')
        if(result.get('bound')?.quote===previous.quote)result.delete('bound')
      }
    }
    if(outside)other=outside
    for (const f of parsed)result.set(f.metric,f)
    if(/试一[批次单笔下]|小单.*试|参加.*试单|不考虑试单|愿意.*试|拒绝试单|拿.*小单|愿意参与|不愿参加|先验收.*再谈/.test(l.text)||/愿不愿|愿意.*参加|一轮试单/.test(asked)&&/可以|参加|不行|暂时不|试试|行啊|愿意/.test(l.text)){
      const quote=l.text.slice(0,650)
      result.set('demand',{metric:'demand',value:quote,quote})
    }
  }
  return {notes:[...result.values()],other,clarify:other&&!result.has('open')?other:undefined}
}
export function makeDraft(b:Book,org:string,m:Metric='note',item?:Snippet,call=false):Draft{
  const o=b.orgs.find(o=>o.id===org)??b.orgs[0]
  const s=b.sectors.find(s=>s.id===o.sid)!
  const period=m==='bulk'?'试单后 · 大货采购去向':['open','bound'].includes(m)?'未来 12 个月 · 可转单口径':m==='gross'?'上一年度 · 全部外协':['lead','goal'].includes(m)?'近期小批量订单 · '+s.process+'周期':'本期 · '+s.name
  const verified=call&&currentFacts(b.facts).some(f=>f.org===o.id&&f.metric===m&&f.trust==='verified'&&!expired(f))
  return {org:o.id,metric:m,value:item?.value??(isText(m)?'':0),trust:'reported',date:today(),days:['power','space','slots'].includes(m)?30:90,origin:call?'语音回访':'走访',source:o.name+(o.person?' · '+o.person.split(' · ')[0]:''),scope:period,quote:item?.quote??'',resolution:isText(m)||verified?'alongside':'replace'}
}
