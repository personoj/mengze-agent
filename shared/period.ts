/** Quantity scope is independent of when a call took place. Keep off-period
 * statements in the transcript and ask for the year instead of projecting them. */
export interface DifferentPeriod {
  kind:'short'|'past'|'present'
  period:string
  phrase:string
  volume?:number
  unit:string
  question:string
}
const spans=/未来\s*(?:12|十二)\s*个?月|未来一年|过去一年|接下来一年|下一年(?:度)?|明年(?:全年)?|明后年|下年度|全年|年可转|一年(?:合计|总共|下来|里|内)?|按年|年均|[上这本今下前后去明]半年|上个?年度?|去年(?:全年)?|前年|今年(?:全年)?|本年度?|[上本下这前后]个?(?:季度|月|星期|礼拜|周|月度)|[每一两三四五六七八九十0-9]+个?(?:季度|星期|礼拜|月|周)|每[日天季]|本季度|一整年|月均|月度|单月|按月|当月|旺季(?:时)?|淡季|这批|那批|上一?批|这一?(?:单|笔)|首单|单笔|这笔|[一二三四]季度/g
const annual=/未来|接下来|下一年|明年|下年度|全年|按年|年可转|年均|一年|一整年/
function matchSpan(left:string,tail:string){
  const text=left.slice(-90)
  const explicit=tail.trim().match(/^(?:[\/／]\s*(?:月|日|天|周|季(?:度)?)|(?:只是|是|算|指)(?:我们)?(?:一个月|上个?月|这个?月|本月|上季度|过去一年|去年|今年|这批|这单|这笔|单月|月均|每月)|(?:一个月|每月|每周|每天|一季度|一年)(?:$|的|左右|而已))/)?.[0]
  if(explicit)return explicit.replace(/^(?:只是|是|算|指)(?:我们)?/,'')
  return [...text.matchAll(spans)].at(-1)?.[0]
}
export function differentPeriod(left:string,tail:string,asked:string,unit:string,volume?:number):DifferentPeriod|undefined {
  const phrase=matchSpan(left,tail)
  if(!phrase)return
  const past=/去年|前年|过去一年|上个?年度?|上一年/.test(phrase)
  const present=/今年|本年度?/.test(phrase)
  if(present&&!/明年|下一年|未来/.test(asked)||!past&&!present&&annual.test(phrase))return
  const period=phrase==='明后年'?'两年':past?'往年':present?'本年':/批|笔|单(?!月)/.test(phrase)?'单笔':/月/.test(phrase)?'月度':/季度|每季|\/季/.test(phrase)?'季度':/旺季|淡季/.test(phrase)?'季节':/半年/.test(phrase)?'半年':/周|星期|礼拜/.test(phrase)?'每周':'单日'
  const what=/^(?:上个?月|本月|这月|上个?季度|去年|旺季|淡季|今年|上半年|下半年|这批|这单)$/.test(phrase)?phrase+'的量':period==='月度'?'一个月的量':period==='单笔'?'这笔订单':'这个数'
  return {kind:past?'past':present?'present':'short',period,phrase,unit,volume,question:what+'我记下了。未来一年，扣掉客户指定的，能转回本地多少'+unit+'？'}
}
export const periodCorrection=(s:string)=>/刚才|刚刚|前面|方才|刚说|刚报|之前说|说错|口误|更正|我说的|那是|其实是/.test(s)&&!/别管|不用算|都算|折算/.test(s)
