import {diagnose,type Assessment,type Datum} from './analysis.ts'
import {num,pct} from './format.ts'
import type {Metric} from './types.ts'

// Sector operating signals use the periods on the local source documents.
// In particular, they must never be substituted for the county's GDP series.
export type Reading={
  key:Metric
  title:string
  value:string
  line:string
  expression:string
  note:string
  refs:string[]
  now:number|null
  then?:number
  rule?:number
  alert:boolean
}
export function signals(a:Assessment){
  const d=diagnose(a)
  const {s,rules:r}=a
  const {before:b,after:c,growth:g,shareBefore:then,share:now,diff}=d
  const amount=(v:number|undefined)=>num(v,4)
  const raw=(v:number|undefined)=>v==null?'待核':amount(v)+'%'
  const sign=(n:number)=>n>0?'+':''
  const shift=diff==null?'待核两期样本':diff===0?'与上期持平':(diff<0?'下降 ':'上升 ')+num(Math.abs(diff),2)+' 个百分点'
  const local=now.n!=null&&now.n<r.localShare
  const missing=(x:Datum)=>x.issue==='冲突'?'记录有冲突':x.issue==='过期'?'记录已过期':x.issue==='待核实'?'只有推测':'缺少记录'
  const need=(x:Datum,y:Datum)=>[x.n==null?'上期'+missing(x):null,y.n==null?'本期'+missing(y):null].filter(Boolean).join('，')
  const growth:Reading={
    title:'产业产值变动',value:g==null?'待核':sign(g)+pct(g),key:b.n==null?'outputBefore':'output',
    line:g!=null?amount(b.n)+' → '+amount(c.n)+' 亿元':b.n===0?'上期产值为零':need(b,c),
    expression:g==null?b.n===0?'上期为零，不能计算增速':need(b,c):
      `（${amount(c.n)} − ${amount(b.n)}） ÷ ${amount(b.n)} × 100%`,
    note:s.name+'样本产值，单位为亿元。用上期作基数。产值增长只能说明这个行业的样本规模扩大，本地企业能留下多少订单还要看采购去向。',
    refs:[...b.refs,...c.refs],now:c.n??null,then:b.n,alert:g!=null&&g<0,
  }
  const share:Reading={
    title:'本地配套率',value:pct(now.n,r.localShare),key:then.n==null?'shareBefore':'share',
    line:diff==null?need(then,now):shift,
    expression:diff==null?need(then,now):`本期 ${raw(now.n)} − 上期 ${raw(then.n)} = ${sign(diff)}${num(diff,2)} 个百分点`,
    note:`样本企业向本县采购的金额占全部采购额的比重。占比下降或低于 ${raw(r.localShare)} 就要查订单去向。${diff!=null&&diff<0?'占比下降时，本地采购额仍可能增长。要分开核对本地采购额和采购总额。':'试单只能说明几家企业的交付情况，不能用来替换这项统计。'}`,
    refs:[...then.refs,...now.refs],now:now.n??null,then:then.n,alert:local||(diff!=null&&diff<0),
  }
  function check(key:'operating'|'occupancy'):Reading{
    const v=d[key],rule=r[key],project=key==='operating'
    const alert=v.n!=null&&v.n<rule
    return {key,title:project?'项目投产率':'厂房使用率',value:pct(v.n,rule),
      expression:project?'已投产项目数 ÷ 本期应投产项目数':'已使用面积 ÷ 可租用厂房总面积',
      line:v.n==null?missing(v):'观察线 '+raw(rule),
      note:(project?'取产业专班汇总的比例。低于 '+raw(rule)+' 时，逐项查延期、要素缺口与退出。':
        '取'+(a.park?.name??'园区')+'台账中的比例。低于 '+raw(rule)+' 且产值下降时，先查闲置场地和老企业订单。')+'铜色刻度标记本地业务观察线，只用于安排调查。',
      refs:v.refs,rule,now:v.n??null,alert,
    }
  }
  const header=g==null||diff==null?'产业规模和本地配套':g>0&&diff<0?'产值在涨，本地配套率却在降':
    g<0&&diff>0?'产值在降，本地配套率回升':g*diff>0?'产值和本地配套率同步'+(g>0?'上升':'下降'):
    (g?'产值'+(g>0?'增长':'下降'):'产值持平')+'，本地配套率'+(diff===0?'持平':diff<0?'下降':'上升')
  return {d,header,readings:[growth,share,check('operating'),check('occupancy')]}
}
