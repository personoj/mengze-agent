import type {Assessment} from './analysis.ts'
import type {Dialogue,Organization} from './types.ts'
import {interviewLedger} from './extract.ts'
import {label,num} from './format.ts'
import {prompts} from './story.ts'

export type Question={title:string,text:string,idx:number,reason:string}
export type Followups=(lines:Dialogue[])=>{next?:Question,choices:Question[]}
function question(title:string,text:string,reason:string):Question{
  return {title,text,idx:prompts.indexOf(text),reason}
}

// The first two questions have recordings available in the demo, but it is the
// caller's evidence gap, not the position in a recording, that picks the next one.
export function survey(a:Assessment,org:Organization,topic?:string){
  const s=a.s,profile=a.rows.find(row=>row.org.id===org.id)
  const key=org.id==='hechuan'&&profile?.gross.n===2400&&!profile.open.refs.length
  const gaps=a.gaps.filter(g=>g.org.id===org.id)
  const intro=gaps[0]?.question??'您好，最近生产或配套上有什么需要解决的困难？'
  const trigger=topic??intro
  const initialKey=key&&(!topic||topic===intro||/外协.*能转|可转单量/.test(topic))&&!/报价|试单|机时|打样/.test(topic??'')
  const repeat=a.purchase?.orders
  const extra=org.id==='rice'&&org.name==='泽丰米业'&&a.provider?.name==='汇彩包装'&&repeat?.who.id===org.id&&repeat.stage==='stayed'&&/大货|后续采购/.test(trigger)
  const opening=extra?prompts[5]:initialKey?prompts[0]:trigger
  const follow:Followups=lines=>{
    const completed=lines.filter(l=>!l.cut&&l.text.trim())
    const answers=completed.filter(l=>l.speaker==='company')
    const asked=completed.filter(l=>l.speaker==='officer').map(l=>l.text)
    const {notes:snippets,clarify}=interviewLedger(completed,s)
    const find=(metric:string)=>snippets.find(n=>n.metric===metric)
    const transfer=find('open')?.value
    const bound=find('bound')?.value
    const lead=find('lead')?.value
    const goal=find('goal')?.value
    const options:Question[]=[]
    const known=typeof transfer==='number'
    const last=answers.at(-1)?.text??''
    const simplified=(t:string)=>t.replace(/[\s。！.，,、？?!“”]/g,'')
    const already=(q:Question)=>asked.some(t=>simplified(t)===simplified(q.text))
    let next:Question|undefined
    function offer(q:Question,guide=false){
      if(already(q)||q.text===opening||options.some(x=>x.text===q.text||x.title===q.title))return
      options.push(q)
      if(guide&&!next&&answers.length>0&&answers.length<3)next=q
    }
    if(extra){
      if(answers.length&&!/检测报告|清单|凭证/.test(last))offer(question('核实凭证','大货采购这件事，方便核对一份脱敏凭证吗？','分开核对口述与凭证'))
      return {next,choices:options}
    }
    const negotiate=!!(initialKey||profile?.estimated||gaps[0]?.metric==='open'&&profile?.missing)
    if(negotiate){
      const reported=find('gross')?.value
      const amount=typeof reported==='number'?reported:profile?.gross.n
      const invalid=typeof transfer==='number'&&amount!=null&&transfer+(typeof bound==='number'?bound:0)>amount
      if(clarify){
        offer(question('年度口径',clarify.question,'问清全年可转量'),true)
      }else if(invalid){
        offer(question('统计口径','这几个数加起来超过了原来的外协量。能按同一年度，再帮我核对总量、可转量和指定量吗？','数量对不上'),true)
      }else if(!known&&answers.length&&!/不清楚|不知道|没法|没准数|暂时不便|回去核实/.test(last)){
        offer(question('转单量','除去客户指定的部分，未来一年确定能转回本地的有多少'+s.unit+'？','还缺可转量'),answers.length===1)
      }else if(known&&transfer>0){
        if(lead==null&&goal==null&&!asked.some(t=>/改进什么|本地.*改进|现在要几天/.test(t))){
          const text=key&&transfer===600?prompts[1]:'接这 '+num(transfer)+' '+s.unit+'，本地最需要补什么？'+s.process+'现在要几天，您希望几天？'
          offer(question(s.process+'交期',text,'核实接单条件'),true)
        }else if(lead!=null&&goal==null)offer(question('期望交期','目前'+s.process+'要 '+num(Number(lead))+' 天，您希望几天内完成？','还缺目标天数'),true)
        else if(lead==null&&goal!=null)offer(question('实际交期','您希望 '+num(Number(goal))+' 天内完成，目前一般要等几天？','还缺实际天数'),true)
        if(bound==null&&amount!=null&&transfer<amount)offer(question('指定采购','其余订单里，有多少是客户指定的供应商？','还需区分指定采购'))
      }else if(known&&transfer===0){
        offer(question('未转原因','现在不能转，主要是客户指定供应商，还是本地能力跟不上？','调查不能转单的原因'),answers.length===1)
      }
      if((known&&transfer>0||!answers.length)&&!answers.some(l=>/愿意|不考虑|试一[批笔单]|试试|拿.*小单/.test(l.text))){
        offer(question('试单意愿',prompts[2],'核对试单意愿'))
      }
    }
    if(answers.length&&org.kind==='园区'&&(/配电|用电|增容|千伏安|电力/i.test(opening+last))&&!/批复|到位|等通知|没定|核实/.test(last)){
      offer(question('兑现时间','这部分电力什么时候可以交付？有供电部门的书面确认吗？','核实可交付日期'),answers.length===1)
    }
    if(answers.length&&org.kind==='招商线索'&&/用电|电力|千伏安|配电/.test(opening+last)&&!/分期|分批|错峰|核实/.test(last)){
      offer(question('分期投产','首期可以分批开机吗？请把最低用电和投产规模分开说一下。','核实启动条件'),answers.length===1)
    }
    for(const g of gaps){
      if(find(g.metric)||g.metric==='open'&&negotiate)continue
      offer(question(label(g.metric,s),g.question,g.why))
    }
    if(answers.length&&!options.length&&!asked.some(t=>/材料|清单|佐证/.test(t)))offer(question('佐证材料','这次提到的情况，后续可以用什么材料核实？','核对证据来源'))
    return {next,choices:options}
  }
  const supplemental=((org.id==='chi'&&opening===prompts[3])||(org.id==='lake'&&opening===prompts[4]))&&!a.get(org,'lead').refs.length&&!a.get(org,'goal').refs.length
  return {story:!!key||supplemental||extra,opening,initial:prompts.indexOf(opening),follow}
}
