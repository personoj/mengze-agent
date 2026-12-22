import type { Book, Plan, StudyInputs } from './types.ts'
import type { Assessment } from './analysis.ts'
import { classify,initialFocus,studyNotes,type Archetype } from './study.ts'
import { num, pct, unique } from './format.ts'
import { asNumber } from './extract.ts'
import { investigation } from './field.ts'

export const countyResearch='课题组《县域经济产业集群与产业园区共生模式研究报告》§7.1 式（7-3）'
export const countyBoundary='规上企业数增长时，GDP 除以规上企业数的年均对数变化为正判共生型，非正判依附型。企业数未增长时，人口净流均值为正判过流型，非正判衰退型。所需数据不足则待定。'
export const corridor='已有产业吸引人才、资金和技术。园区把流入转成投产和协作，再看采购、技能与服务能否在本地积累。'
export function isStudyQuestion(text:string,follow=false){
  const normalized=text.normalize('NFKC').replace(/\s/g,'').toLowerCase()
  if(/(共生型|依附型|衰退型|过流型|县域分型|依附还是|共生模式|县域共生|产业共生|园区共生|集群共生|什么类型的县|县域类型|分型依据|分型标准|分型结果|县域初判|共生理论|四种类型|分哪一型|判成这一型|共生关系|单位企业产出|人口净流|规上企业数|规上企业.{0,9}家|gdp.{0,10}亿|gdp.{0,14}企业|gdp(?:如果|改为|降到|调到|改到|改成|提高到|是|为|变成)?[+0-9]{2,}|企业数.{0,18}gdp|引力.*转化.*积累)/.test(normalized))return true
  if(/(共生|分型|引力|积累|转化|(?:算|判|属于|是)哪一?型)/.test(normalized)&&/(县|园区|集群|研究|证据|理论|课题|根据|依据|判断|能力|规模|数据|云梦|地区|为什么)/.test(normalized))return true
  return follow&&/为什么|怎么判|依据|算法|改成|如果|数据|初判|增长|下降|正数|负数|判据|原值|按档案|恢复|分界|临界|本县|原来|换地|先查|假设|哪一型|那什么|引力|积累|转化|四型|分型|规模|期末|gdp|规上|净流|临界|哪一年|只看|误判/.test(normalized)&&!/采购|订单|转单|可转|能转|再招|招商|产线|检验|能接住|电力|项目|厂房|招什么|引进|该不该招|找谁谈|去哪找|要不要招|订单覆盖率/.test(normalized)
}
type CountyTrial=NonNullable<Plan['countyTrial']>
const scalar='([+负-]?(?:\\d+(?:\\.\\d+)?|[零〇一二两三四五六七八九十百千万亿点]+))'
export function countyConditions(text:string,basis?:Plan,sample?:StudyInputs){
  const t=text.normalize('NFKC').replace(/\s/g,'').toLowerCase().replace(/[,，](?=\d{3}(?!\d))/g,'')
  const ret:CountyTrial=basis?.intent==='study'&&!/按档案|恢复|原值|回到原|不假设|回到实际|本县实际|实际数据|先前档案|去掉假设/.test(t)?{...basis.countyTrial}:{}
  if(!/若|如果|假设|假如|要是|设为|换成|改为|调整|改到|调到|变为|只有|改成|增至|涨到|少到|降到|减少到|降为|变成|达到|降至|提高到|为零|翻倍|当作|取值|来算|转正|转负|保持不变|持平|未增长/.test(t))return Object.keys(ret).length?ret:undefined
  const get=(tag:string,unit:string)=>{
    const expr=new RegExp('(?:'+tag+')(?:在?[0-9]{4}年)?(?:从|由)?(?:'+scalar+unit+')?(?:降至|改到|升到|增加到|增至|提高到|取值|设为|只有|降到|是|为|改成|变成|改为|调为|调整为|降为|调到|仅有|变为|达到|减到|减少到|涨到|取|到|有|均值|变到|末|最后|只剩|最终|为止|变|:|=){0,4}'+scalar+unit,'gu')
    const m=[...t.matchAll(expr)].at(-1)
    if(!m)return
    const str=m[2]
    const value=asNumber(str.replace(/^[+负-]/,''))*(/^[负-]/.test(str)?-1:1)
    if(Number.isFinite(value)&&Math.abs(value)<=1e10)return value
  }
  const change='(?:设为|改到|调到|改成|为|是|变成|达到|增至|换成|降到|改为|只有|=|:)'
  const readBare=(label:string)=>{
    const m=new RegExp('(?:'+label+')'+change+scalar+'(?=[，,。；;?!？了时呢且和或]|$)').exec(t)
    return m?asNumber(m[1]):undefined
  }
  const gdpLabel='gdp|地区生产总值|生产总值'
  const firmLabel='规上企业数(?:量)?|规上企业|规模以上企业数?|企业数量?|企业家数'
  const gdp=get(gdpLabel,'亿(?:元)?')??readBare(gdpLabel)
  const count=get(firmLabel,'家')??readBare(firmLabel)
  const mean=get('人口净流(?:入)?(?:均值|平均值|年均值)?|净流均值','(?:人)?')
  const steady=/(?:企业数(?:量)?|规上企业|企业家数)(?:与期初|跟期初|和期初|跟原来|和原来|还是|继续|仍然)?(?:保持不变|没有变化|不变|持平|没变|不增不减|零增长|增速为零|增长率为0|增长率为零)/.test(t)
  const down=/(?:企业数(?:量)?|规上企业|企业家数)(?:也|出现|呈现|一直|仍然|持续)?(?:减少|降低|下降|缩减|变少|下滑|负增长)/.test(t)
  const notUp=/(?:企业数(?:量)?|规上企业|企业家数)(?:一直|仍然|也)?(?:没有|并没有|不再|没|不|未)(?:增多|增加|增长|增|上升)/.test(t)
  if(count!=null&&count>0&&count<=1e10&&Number.isInteger(count)){
    ret.firmEnd=count;delete ret.firms
  }else if(steady||down||notUp){
    delete ret.firmEnd
    if(steady&&sample?.firmStart){ret.firmEnd=sample.firmStart;delete ret.firms}
    else ret.firms=steady?'flat':down?'down':'notUp'
  }
  if(gdp!=null&&gdp>0&&gdp<=1e10)ret.gdpEnd=gdp
  else if(/gdp|地区生产总值/.test(t)&&/(同比例增长|等比例增长|同比例增加|增速相同|增速相等|同步等速|一样的增速|同速增长)/.test(t)&&sample?.firmStart&&sample.gdpStart&&!ret.firms&&(ret.firmEnd??sample.firmEnd)){
    ret.gdpEnd=sample.gdpStart*(ret.firmEnd??sample.firmEnd!)/sample.firmStart
  }
  if(mean!=null){ret.flowMean=mean;delete ret.flow}
  else if(/人口净流|净流均值|净流入|人口净迁/.test(t)){
    const last=t.split(/人口净流(?:入)?|净流均值|净流入|人口净迁/).at(-1)??''
    const terms=last.split(/[，,。？?；]/)[0].slice(0,16)
    if(/不为正|非正|小于等于0|不大于0|小于等于零|不大于零/.test(terms))ret.flow='notPositive'
    else if(/转正|为正|是正|正数|大于0|大于零|高于0|高于零/.test(terms))ret.flow='positive'
    else if(/转负|为负|是负|负数|小于0|小于零|低于0|低于零/.test(terms))ret.flow='negative'
    else if(/持平|为零|等于零|是零/.test(terms)){ret.flowMean=0;delete ret.flow}
    if(ret.flow)delete ret.flowMean
  }
  return Object.keys(ret).length?ret:undefined
}

export function adjustedCounty(data:StudyInputs,p?:Pick<Plan,'countyTrial'>){
  const {firms,flow,...counts}=p?.countyTrial??{}
  const sample={...data,...counts}
  if(flow)sample.flowMean=null
  if(firms)sample.firmEnd=null
  const numeric=classify(sample)
  if(!firms&&(!flow||numeric.factor!=='flow'))return numeric
  // Qualitative "did not grow" and "net outflow" are enough to select a
  // branch. They are not measurements, so never supply a made-up growth rate.
  const value=flow??(sample.flowMean==null?null:sample.flowMean>0?'positive':sample.flowMean===0?'zero':'negative')
  const kind:Archetype=value==null?'待定':value==='positive'?'过流型':'衰退型'
  const short=(firms==='down'?'规上企业数下降':firms==='flat'?'规上企业数持平':'规上企业数未增长')+'，'+(value==null?'还缺人口净流均值':'人口净流均值'+(value==='positive'?'为正':value==='negative'?'为负':value==='notPositive'?'非正':'为零'))
  return {...numeric,kind,short,focus:initialFocus[kind],notes:studyNotes[kind],factor:'flow' as const}
}
export function inputWords(p:Partial<Plan>){
  const w=p.countyTrial
  if(!w)return ''
  const firms=w.firms?'规上企业数'+(w.firms==='flat'?'持平':w.firms==='down'?'下降':'未增长'):w.firmEnd!=null?'期末规上企业 '+num(w.firmEnd)+' 家':''
  const flow=w.flow?'人口净流均值'+(w.flow==='positive'?'为正':w.flow==='negative'?'为负':'非正'):w.flowMean!=null?'人口净流均值 '+num(w.flowMean,4):''
  return [firms,w.gdpEnd!=null?'期末 GDP '+num(w.gdpEnd,4)+' 亿元':'',flow].filter(Boolean).join('，')
}
export function breakpoint(data:StudyInputs){
  const {gdpStart,firmStart,firmEnd}=data
  if(gdpStart==null||!firmStart||!firmEnd||firmEnd<=firmStart)return null
  return gdpStart*firmEnd/firmStart
}
export function coefficient(value:number|null){
  if(value==null)return '待核'
  if(value!==0&&Math.abs(value)<.005)return value>0?'略高于 0%':'略低于 0%'
  return (value>0?'+':'')+num(value,2)+'%'
}
export function traceCounty(b:Book,p:Plan,a:Assessment){
  const d=adjustedCounty(a.study.data,p),s=d.data
  const condition=inputWords(p)
  const output=breakpoint(s)
  const lead=investigation(a,d,!condition)
  const check=lead.checks[lead.focus]
  const sample=b.demo?'演练样本':'本地档案'
  const result=(d.kind==='待定'?'县域分型待定':'县域初判为'+d.kind)+'。'
  const opened=condition?'按“'+condition+'”试算，'+result+'原档案仍为'+a.study.kind+'。':b.area+sample+'初判为'+d.kind+'。'
  const inputs=(s.firmStart!=null&&s.firmEnd!=null?s.firstYear+' 至 '+s.lastYear+' 年，规上企业从 '+num(s.firmStart)+' 家到 '+num(s.firmEnd)+' 家，':'')
  const conditional=d.factor==='flow'&&(p.countyTrial?.firms||p.countyTrial?.flow)
  const reading=conditional?(d.kind==='待定'?'还缺人口净流均值。':inputs?'企业数未增长，按题设的人口净流方向判别。':'企业数未增长时，先查人口净流向。'):d.kind==='待定'?inputs+d.short+'。':d.factor==='flow'?inputs+'企业数未增加。'+s.flowStart+' 至 '+s.flowEnd+' 年人口净流均值为 '+num(s.flowMean,4)+'，按正负分支判断。':
    inputs+'企业数增加。GDP 从 '+num(s.gdpStart,3)+' 亿到 '+num(s.gdpEnd,3)+' 亿元，GDP ÷ 规上企业数的年均对数变化为 '+coefficient(d.capacity)+'。'
  const line=d.factor==='ability'&&output!=null?'按这个企业数，期末 GDP 须高于 '+num(output,5)+' 亿元才进入共生型，恰好相等仍是依附型。':
    d.factor==='flow'?'人口净流均值高于 0 为过流型，等于或低于 0 为衰退型。':'先补齐同口径的县域统计。'
  const field=check.evidence||check.question
  const shift=!condition?'':a.study.kind!==d.kind?'核查方向随之改变。原来'+a.study.focus+'，试算后'+d.focus+'。':'初判与核查方向都没有变化，'+d.focus+'。'
  const route=condition?shift+check.question:d.focus+'。'+a.s.name+'可以先核实这一点。'+field.replace(/[。]+$/,'')+'。'
  const guard='试单、交期、本地配套率和约谈门槛用于业务核查，均不参与县域分型。'
  const thresholds=[a.gate.n!=null?pct(a.gate.n)+' 来自'+(a.lead?.name??'项目方')+'的约谈条件':'',a.target!=null?num(a.target)+' 天是企业希望的最短'+a.s.process+'周期':''].filter(Boolean).join('，')
  const trace=[countyResearch,s.source?'样本出处为'+s.source:'县域样本暂缺',opened,reading,line,countyBoundary,corridor,route,d.notes.alternative,guard,thresholds].filter(Boolean).join('\n')
  return {condition,d,lead,check,opened,reading,line,shift,route,guard,thresholds,trace,refs:unique([...check.refs,...a.gate.refs,...a.waits.flatMap(t=>t.refs)])}
}
export function replyCounty(b:Book,p:Plan,a:Assessment,text:string){
  const t=traceCounty(b,p,a)
  const rules=/四型|四种|哪几种|怎么分|如何分|分型标准|怎么判|式[（(]?7/.test(text)
  const theory=/引力|转化|积累|理论|如何共生|共生关系/.test(text)
  const bounds=/企业反馈|订单|交样|打样|试单|交期|招商|7天|门槛|配套率|约谈|%|％/.test(text)
  const origin=/依据|出处|谁提|报告|研究/.test(text)
  const cut=/假设|分界|临界|多少|怎样才能|怎么样才|高于|超过|改变|变成|会变|才算|假如|如果|门槛|换个/.test(text)
  const intro=theory?corridor+'\n':rules&&(!t.condition||/四型|四种|分型标准/.test(text))?countyBoundary+'\n':''
  const end=bounds?(t.thresholds?t.thresholds+'。':'')+t.guard:t.route
  return intro+t.opened+t.reading+(cut?t.line:'')+'\n'+end+(origin?'\n依据为'+countyResearch+'。':'')
}
