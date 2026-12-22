import type { Book,Industry,Organization,Plan } from './types.ts'
import {asNumber} from './extract.ts'
import {differentPeriod} from './period.ts'
import {validNumber} from './format.ts'
import {lookup} from './analysis.ts'

const normalized=(s:string)=>s.normalize('NFKC').replace(/\s/g,'').toLowerCase()
const numeric='([0-9]+(?:,[0-9]{3})*(?:\\.[0-9]+)?[万千百亿]?|[零〇一二两三四五六七八九十百千万亿点]+)'
const inherited=['capacity','gate','needPower','needSpace','supplyPower','supplySpace','plusPower','plusSpace','open','supplement'] as const
const escaped=(str:string)=>str.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')

/** Resolve each quantity against its own clause. A local order is not the
 *  new line's production capacity, nor is a site's supply a project's load. */
export function readAssumptions(b:Book,s:Industry,q:string,p:Plan,org?:Organization,basis?:Plan){
  const str=normalized(q).replace(/百分之([零〇一二两三四五六七八九十百点]+)/g,(_,text)=>asNumber(text)+'%')
  if(basis?.sid===s.id&&!/原始条件|按原来|按原条件|回到原|实际情况|按实际|回到档案|按档案|看原始|档案原值|重新按实际|原口径|不要假设|取消假设|不作假设|别假设|去掉假设|重置条件|不按假设|忘掉假设/.test(str)){
    for(const k of inherited)if(basis[k]!=null)p[k]=basis[k]
    if(basis.open!=null&&basis.org)p.org=basis.org
    if(basis.transfers)p.transfers={...basis.transfers}
  }
  if(/(?:去掉|不计|不含|拿掉|撤掉|取消|不算|扣除|减去|不考虑|放弃)(?:入|掉|新增|这|那|一|的|笔|份|家|新|另|刚才|刚刚){0,7}(?:买家|客户|订单|意向|增量|需求|转单|来单)/.test(str))delete p.supplement
  const firms=b.orgs.filter(x=>x.sid===s.id&&x.kind==='本地企业')
  const owned=(pos:number)=>{
    const before=str.slice(0,pos)
    const scored=firms.map(o=>{
      const name=normalized(o.name)
      const short=name.slice(0,2)
      const when=name.length>3&&!['本地','企业','公司','食品','园区'].includes(short)?Math.max(before.lastIndexOf(name),before.lastIndexOf(short)):before.lastIndexOf(name)
      return {o,when}
    }).sort((a,b)=>b.when-a.when)
    if(scored[0]?.when>=0)return scored[0].o
    if(org?.kind==='本地企业')return org
    const implied=firms.filter(o=>b.facts.some(f=>f.org===o.id&&f.metric==='gross'))
    return implied.length===1?implied[0]:firms.length===1?firms[0]:undefined
  }
  const unit=normalized(s.unit)
  const state=lookup(b,s.id)
  const lead=state.leads.find(o=>o.id===p.org)??state.leads[0]
  // Every token is assigned a role. A deficit, a past receipt or a coverage
  // result is evidence being discussed, never a new load or a screening gate.
  const change=/(假如|要是|假设|如果|假定|改成|改为|换成|缩到|下调|降至|降到|减少到|增加到|改到|提高到|调低|调高|调至|变成|压到|只需|只用|首期|一期|再补|多给|增容|扩容|提高至|改小|扩大到|放宽|变为|现在只|调到|做到)/
  const asking=/(怎么来|哪来|哪里来|哪儿来|从哪|凭什么|怎么算|如何算|怎么得|怎么会|怎么推|为何|为什么|原来|当时|口述|是谁说|之前|听说|对不对|真的吗|准吗|来源|判断依据|出处|证明|证据|回访前|凭证|论文|报告里|按档案|有误|如何得)/
  const clause=/(?:[,;:。!?？]|\b但\b)/
  const setBuyer=(who:Organization,n:number)=>{
    if(!validNumber('open',n))return
    if(p.periodNote)p.periodNote=p.periodNote.replace(/请先向.*$/,'按另行说明的年可转量试算。')
    if(p.open!=null&&p.org&&p.org!==who.id)p.transfers={...p.transfers,[p.org]:p.open}
    if(p.transfers)delete p.transfers[who.id]
    p.open=n
    p.org=who.id
  }
  const give=(who:Organization,n:number,ratio=false)=>{
    const open=state.get(who,'open').n,held=state.get(who,'bound').n,gross=state.get(who,'gross').n
    if(open==null||held==null||held<0||gross!=null&&open+held>gross+.000001)return
    const add=ratio?held*n:n
    if(!Number.isFinite(add)||add<0||add>held+.000001)return
    setBuyer(who,+(open+add).toFixed(6))
  }
  const lift='(?:释放|放开|解锁|解除|松绑|放行|取消指定|改由本地做)'
  const release=new RegExp(lift)
  const part=new RegExp(lift+'(?:其中|原厂|原来|这里面|锁定量|锁定|指定量|指定|订单|的|了|其中的){0,4}(一半|半数|全部|所有|全部订单|三分之一|三分之二|四分之一|四分之三|[一二两三四五六七八九十]成|[0-9]+(?:\\.[0-9]+)?%)','g')
  const ratios:Record<string,number>={'一半':.5,'半数':.5,'全部':1,'所有':1,'全部订单':1,'三分之一':1/3,'三分之二':2/3,'四分之一':.25,'四分之三':.75}
  for(const m of str.matchAll(part)){
    const who=owned(m.index)
    if(who)give(who,ratios[m[1]]??(m[1].endsWith('成')?asNumber(m[1][0])/10:parseFloat(m[1])/100),true)
  }
  const tokens=new RegExp(numeric+'(千伏安|kva|平方米|平米|m2|%|'+escaped(unit)+'|吨|件|套|台|个|箱|米|包|批|单|卷)','gu')
  let split=0,carry=''
  for(const m of str.matchAll(tokens)){
    const pos=m.index
    if(m[2]==='个'&&/^(?:新|潜在|额外)?(?:客户|买家|企业|采购方|意向|订单|供方)/.test(str.slice(pos+m[0].length)))continue
    const before=str.slice(split,pos)
    const prior=before.split(clause).at(-1)??''
    const left=(carry+(prior||before)).slice(-28)
    const next=str.slice(pos+m[0].length,pos+m[0].length+18).split(clause)[0]
    const hypothetical=change.test(left)||/^(?:的)?(?:条件下|如何|的话|时|后再算)/.test(next)||change.test(before)&&!asking.test(str)
    const u=m[2],v=asNumber(m[1])
    split=pos+m[0].length
    carry=''
    if(!Number.isFinite(v)||v<0||v>1e10)continue
    if(/(?:从|由)$/.test(left)&&/^(?:改|升|变|调|下调|降低|降|增|提高|减少|改成|调整|增加|缩小)*(?:至|为|到|成)/.test(next)){
      carry=left
      continue
    }
    if(!hypothetical&&asking.test(str))continue
    if(u==='%'){
      if(release.test(left)||/配套|投产|增长|毛利|成本|利润|占比|入驻|出租|利用率/.test(left))continue
      const goal=/门槛|约谈线|约谈条件|约谈要求|约谈标准|订单要求|最低|阈值|至少|覆盖要求|覆盖率要求|底线/.test(left)||/^(?:的)?(?:约谈线|门槛|阈值|才谈|才能谈|才约谈|就可以约谈|即可约谈|就约谈)/.test(next)
      if(goal&&validNumber('gate',v)&&(hypothetical||state.get(lead,'gate').n!==v))p.gate=v
      continue
    }
    if(['千伏安','kva','平方米','平米','m2'].includes(u)){
      const power=['千伏安','kva'].includes(u)
      const supply=power?'supplyPower':'supplySpace',plus=power?'plusPower':'plusSpace',need=power?'needPower':'needSpace'
      const explicitGap=/(?:电力|厂房|用电|配电|面积|可用)?(?:缺口|短缺量|差额|还差|还缺|仍缺)(?:若|如果|现在|只|改成|变成|改为|扩大到|减到|变为|为|是|有|仅|还有|了|缩到|缩小到|降至|降到|涨到|达到|变到){0,5}$/.test(left)
      if(explicitGap){
        if(hypothetical||/假如|如果|假设|变成|改为/.test(str)){
          const original=p[need]??state.get(lead,need).n
          if(original!=null&&original>=v){
            p[supply]=+(original-v).toFixed(6);delete p[plus]
            if(power)p.gapPower=v
            else p.gapSpace=v
          }
        }
        continue
      }
      // Quoting "still short by 550 kVA" must not shrink a 1,400 kVA project.
      if(/(?:还缺|短缺|缺口|差额|富余|结余|剩下|余下|还差|相差|缺电|欠缺|不够|差了?|少了?|超出|超了|缺)(?:的|有|个|约|为|就|是|大概|大约|接近|近|了|电力|电量){0,4}$/.test(left)||/^(?:的)?(?:厂房|配电|电力|用电)?(?:缺口|差额|不足|缺额|盈余|富余|怎么来|从哪)/.test(next))continue
      const target=/项目|厂方|一期|首期|新增线|产线|要求|需要|所需|用地|用电|耗电|拟建|需求/.test(left)
      const park=/园区|还有|能给|可供|能供|余量|能腾|可用|提供|供电|产房|供给|空余|剩余|增容|扩容|配电|空置|释放|可调配|腾出/.test(left)
      const more=/多给|新增|新加|扩容|增容|多出|腾出|释放|再加|多腾|增加|补足|再补|追加|再提供/.test(left)&&!/(至|到|为|成|变成|提升为|变为|只有|达到|总共|累计|合计|余量为).{0,4}$/.test(left)
      const offered=park&&!target||/(园区|余量|可供|能供|供电|增容|扩容|空余|可用|配电|腾出|园方).{0,8}$/.test(left)&&!/(需|要求|项目|用电|耗电).{0,6}$/.test(left)
      if(offered||more&&!target){
        if(power)delete p.gapPower
        else delete p.gapSpace
        if(more){p[plus]=v;delete p[supply]}
        else if(hypothetical||state.get(state.park,power?'power':'space').n!==v){p[supply]=v;delete p[plus]}
      }else if((target||/要|需|只用|只租|只拿|厂房|用到/.test(left)||hypothetical)&&(hypothetical||state.get(lead,need).n!==v))p[need]=v
      continue
    }
    const multiplier=unit.startsWith('万')&&u!==unit?1/10000:1
    if(u!==unit&&!(unit.startsWith('万')&&u===unit.slice(1)))continue
    const n=+(v*multiplier).toFixed(6)
    if(/(?:不能转|不能给|不愿转|不能再转|不愿意转|不可能转|无法转|不能承诺|不保证|不一定能转|没有可转|还不确定|不是能转|没说能转|还没确认|未必能转|不算|不计入)(?:的|有|订单|出来|回|本地|这|再|另外|新增|给)?$/.test(prior)||/^(?:的订单)?(?:不能转|无法转|不可转|不能给|已锁定)/.test(next))continue
    const who=owned(pos)
    // A new buyer cannot silently overwrite the one with an external-order
    // total. Keep this conditional amount outside of the entity ledger.
    const fresh=/(?:另有|另外|再有|又有|再来|另|新增|增加|多|再多|再找|多了|又来|新来|再拉|还有)(?:了|一个|一家|一户|一家新|一个新|一笔|一份|个买家|家客户|家企业|个客户)|(?:新|其他|另有|另一个|新增|额外的?)(?:买方|客户|买家|订单|企业|意向|采购方|下游|转单|需求)|(?:新增|多了|新加|再来|增量|另加|额外|多拿到|多争取到|多找到|新争取|新增了)(?:可转|本地|订单|转单|需求)?$/.test(before)
    const offered=/(?:可转|能转|再转|转回|愿意转|转单|愿转|订单|能拿出|能给|愿意给|能下单|意向|愿给|转到|给本地|可下单|可给|下单|能做主|可交给|采购需求|能提供|转给)/.test(prior+next)
    const knownBuyer=firms.some(o=>before.slice(-26).includes(normalized(o.name).slice(0,2))&&!/(?:另有|另外|再有|又有|另|新增|多了?|新来|还有)一[个家户]|新买家|新客户/.test(before))
    const prospective=!knownBuyer&&(fresh||/^(?:的)?(?:额外|新增|新)(?:意向|订单|需求|可转订单)/.test(next))&&offered&&!/(?:年产|新线|产能|规模|总量|交付了|已下单|签收|实际采购|已经下|中标|上次采购|锁定了|不能转|不能给)[^,。]{0,6}$/.test(prior)
    const period=differentPeriod(str.slice(0,pos),next,'未来一年',s.unit,n)
    if(period&&(prospective||/转|给本地|订单|产能|采购|外协/.test(left+next))){
      if(!/已买|实际采购|首单|复购|已经下|采购单/.test(left)){
        p.periodNote='这 '+n+' '+s.unit+'是'+period.period+'数量，不能直接当作年可转量。请先向'+(prospective?'新买家':who?.name??'企业')+'确认未来一年扣掉客户指定后的数量。'
      }
      continue
    }
    if(prospective){
      if(validNumber('open',n)&&n>0&&!/不算|不计|取消|去掉|没有|不能|并非|没法|未必|无法|不愿|剩下|还差|缺口/.test(prior))p.supplement=n
      continue
    }
    if(who&&release.test(left)&&!/(?:指定|锁定)(?:的|约|了|量为)?$/.test(left)){
      give(who,n)
      continue
    }
    if(/再转|多转|追加转单|多拿出/.test(left)&&who){
      const base=state.get(who,'open').n
      if(base!=null)setBuyer(who,+(base+n).toFixed(6))
      continue
    }
    if(/暂缺|还差|差额|缺口|还缺|少了|不足|缺了|还要补|新线补|还得补|差的/.test(left)||/^(?:的)?(?:缺口|空档|差额)/.test(next))continue
    if(/首单|已买|首笔|签收|累计采购|复购|已经下|下过|已下|实际采购|两笔|这笔|采购单|在本地采购了|实际在本地|订单合计|上次采购|已购|已采购|上个月/.test(left)&&!/(可转|能转|转回|可再转|产能|年产).{0,4}$/.test(left))continue
    const volume=/(能转|可转|转单|转回|转给|转入|外协.*转|能给本地|只能给|可在本地采购|能拿出|给到本地|能下单|可交给|愿意给|可转量|能转量|交本地|本地订单|可供订单|转的|转至)/.test(left)||/^(?:的)?(?:能转|可转|转给|转入|转到|转回|可交给)/.test(next)
    const factory=/(产能|产量|设计年产|年产|规模|新建|引进|厂商|项目|拟建|新招|建一条|生产线|产线|线体|投产|首期)/.test(left)||/^(?:的)?(?:产线|生产线|软包装线|产能|设计规模)/.test(next)
    const adjust=/(下调|降至|换成|改成|改为|调到|做到|增加到|降到|缩到|压到|变成|减少到)/.test(left)
    if((volume&&!/(产能|年产|项目|规模|产线).{0,4}$/.test(left))||(!factory&&adjust&&who&&left.includes(normalized(who.name).slice(0,2)))){
      if(who&&(hypothetical||state.get(who,'open').n!==n))setBuyer(who,n)
    }else if((factory||adjust&&!/总量|外协|锁定|客户指定|已下单|缺口/.test(left))&&validNumber('capacity',n)&&(hypothetical||state.get(lead,'capacity').n!==n))p.capacity=n
  }

}
