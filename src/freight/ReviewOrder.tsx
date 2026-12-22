import {useState} from 'react'
import { ArrowRight, Check, ClipboardCheck, FileText, MoveHorizontal, ReceiptText, RotateCcw, X } from 'lucide-react'
import type {Action,OrderReview} from '../../shared/types.ts'
import {num,pct,today} from '../../shared/format.ts'
import {assess} from '../../shared/analysis.ts'
import {orderProofs,summaryOf} from '../../shared/orders.ts'
import {useDesk} from '../store.tsx'
import {Badge,Button,Field,IconButton,Mark} from '../ui.tsx'
import {Type} from '../Type.tsx'
import {materialSound} from '../sounds.tsx'
import {Freight} from './Freight.tsx'
import './review.css'

export function ReviewOrder({task,cancel}:{task:Action,cancel:()=>void}){
  const {b,busy,back,save,toast,go,show}=useDesk()
  const [type,choose]=useState('')
  const [amount,quantity]=useState('')
  const [promise,agree]=useState('')
  const [actual,receive]=useState('')
  const [day,date]=useState(today())
  const [peak,season]=useState(true)
  const [source,cite]=useState('')
  const [note,record]=useState('')
  const [play,repeat]=useState(0)
  const a=assess(b,task.sid)
  const s=a.s
  const first=b.actions.find(x=>x.id===task.repeatOf)!
  const invoice=b.facts.find(f=>f.id===first.outcome?.purchaseFact)!
  const seller=b.orgs.find(o=>o.id===b.actions.find(x=>x.id===first.followTrial)?.org)?.name??'本地供方'
  const buyer=b.orgs.find(o=>o.id===task.org)!
  const name=buyer.name
  const primary=a.purchase?.follow?.id===first.id?a.purchase:undefined
  const summary=primary?.orders??orderProofs(b,first,invoice,buyer,s,today())
  const last=summary.last?.order.day??invoice.date
  const none=amount!==''&&+amount===0
  const measured=+amount>0&&+promise>0&&+actual>0
  const valid=source.trim()&&note.trim()&&day>=last&&day<=today()&&(none||(measured&&+promise<=3660&&+actual<=3660&&+amount<=1e10))
  const late=+(+actual-Number(promise)).toFixed(1)
  const verdict=none?'本期没有新单':!measured?'这一次，交付用了几天？':late>0?'比约定晚了 '+num(late)+' 天':late===0?'正好在约定当天签收':'提前 '+num(-late)+' 天签收'
  const stage=none?'zero':measured&&late>0?'late':measured?'on-time':'fresh'
  const serial=String(62+summary.checked.length).padStart(3,'0')
  function preset(which:'good'|'late'|'none'){
    const n=which==='none'
    choose(which);season(true);date(today())
    quantity(n?'0':String(summary.start>0?Math.max(.1,Math.round(summary.start*15)/10):Math.max(.1,Math.round(Number(primary?.expected.value??600)*10)/100)))
    agree(n?'':'10');receive(n?'':which==='late'?'16':'9')
    cite(name+' · '+(n?'采购台账':'采购单与签收回执')+' MZ-'+serial+'（演练）')
    record(n?'采购方称批量报价仍高，暂未追加本地订单。':'已核对'+seller+'供货单和'+name+'签收记录，数量一致。')
    materialSound.cue('sheet',1)
    repeat(x=>x+1)
  }
  const adjust=(d:number)=>{choose('');receive(String(d))}
  async function confirm(){
    if(!valid||busy)return
    const entry:OrderReview={day,quantity:+amount,peak,agreed:none?undefined:+promise,received:none?undefined:+actual,source:source.trim(),note:note.trim()}
    const next=await save({type:'finish',action:task.id,result:{transaction:entry,summary:summaryOf(entry,buyer,s)}})
    if(!next)return
    materialSound.cue(none||late>0?'hold':'resolve')
    go('insight',s.id,task.inquiry)
    toast(none?'已记录本期未新增采购':'已归档本笔采购和交期')
  }
  return <div className={'order-review '+stage}>
    <div className="press-top">
      <div className="row"><Mark size={25}/><span>采购与签收</span><i/>{name}{b.demo&&<Badge tone="gold">演练</Badge>}</div>
      <IconButton label="关闭" onClick={back}><X size={20}/></IconButton>
    </div>
    <div className="order-central scrollable">
      <div className="order-stage">
        <div className="scene-caption">
          <div className="order-route"><span>{seller}</span><ArrowRight size={16}/><span>{name}</span></div>
          <h2><Type>{verdict}</Type></h2>
          <p><Type>{none?'已有记录保留，这次核对没有新增采购的原因。':!measured?'用采购单上的交货期限，和大货签收单逐项核对。':late>0?'再查排产、加工和运送各用了多久。':peak?'旺季也守住了大货交期。继续核对其他企业的情况。':'常规订单如约签收，还要看旺季交付。'}</Type></p>
        </div>
        <Freight sector={s} buyer={name} seller={seller} region={b.area} quantity={amount===''?summary.sum:+amount} unit={s.unit} actual={measured?+actual:undefined}
          agreed={measured?+promise:undefined} adjust={adjust} peak={peak} replay={play}/>
        <div className="truck-caption">{measured?<><MoveHorizontal size={17}/>拖动车头调整签收天数<button onClick={()=>repeat(x=>x+1)}><RotateCcw size={14}/>重看交期</button></>:<><ReceiptText size={16}/>{none?'核查截止日　'+day:'按本笔订单记录，打样天数另计'}</>}</div>
        <div className="review-sum">
          <button onClick={()=>show({type:'evidence',id:primary?.invoice?.id??invoice.id})}><span>此前已核</span><b>{num(summary.sum,3)} {s.unit}</b></button>
          <span>＋</span><div><span>本次新增</span><b>{amount===''?'待核':num(Math.max(0,+amount),3)+' '+s.unit}</b></div>
          <span>＝</span><div><span>累计采购</span><b>{amount===''?'待核':num(summary.sum+Math.max(0,+amount),3)+' '+s.unit}</b></div>
        </div>
      </div>
      <div className="order-fields">
        {b.demo&&<div className="order-presets"><div><FileText size={15}/>调入演练回执</div>
          <div className="order-examples">{(['good','late','none'] as const).map((k,i)=>
            <button aria-pressed={type===k} onClick={()=>preset(k)} key={k}>{['旺季如约','旺季迟交','暂无新单'][i]}</button>)}</div>
        </div>}
        <div className="dispatch-slip">
          <div className="dispatch-title"><span>本地采购核对联</span><i/><span>第 {summary.checked.length+2} 次</span></div>
          <div className="order-size">
            <Field name={'新增采购（'+s.unit+'）'}><input required placeholder="无新单填 0" value={amount} type="number" min={0} step="any" onChange={e=>{quantity(e.target.value);choose('')}}/></Field>
            <div><span>核对时段</span><div className="season"><button onClick={()=>{season(true);choose('')}} aria-pressed={peak}>旺季</button><button onClick={()=>{season(false);choose('')}} aria-pressed={!peak}>常规</button></div></div>
          </div>
          {!none&&<div className="order-size">
            <Field name="约定交期（天）"><input type="number" value={promise} min={.1} step="any" max={3660} onChange={e=>{agree(e.target.value);choose('')}} placeholder="采购单"/></Field>
            <Field name="实际签收（天）"><input type="number" value={actual} min={.1} step="any" max={3660} onChange={e=>{receive(e.target.value);choose('')}} placeholder="签收单"/></Field>
          </div>}
          <Field name="凭证出处"><input required placeholder="采购单号或台账编号" value={source} maxLength={200} onChange={e=>cite(e.target.value)}/></Field>
          <label className="dispatch-date"><span>核对日期</span><input type="date" value={day} min={last} max={today()} onChange={e=>date(e.target.value)}/></label>
          <Field name={none?'未下单原因':'核对摘录'}><textarea rows={2} maxLength={800} value={note} placeholder={none?'采购方怎么说？':'供货方、收货方与核对结果'} onChange={e=>record(e.target.value)}/></Field>
        </div>
      </div>
    </div>
    <div className="dispatch-foot">
      <span><ClipboardCheck size={16}/>{a.load!=null?'年度订单覆盖率仍为 '+pct(a.load):'不改变年可转量'}</span>
      <Button kind="quiet" onClick={cancel}>返回</Button><Button loading={busy} disabled={!valid} onClick={confirm} icon={<Check size={16}/>}>确认记录并复盘</Button>
    </div>
  </div>
}
