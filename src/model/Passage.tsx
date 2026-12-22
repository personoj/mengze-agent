import { useId,useRef,useState } from 'react'
import { ChevronDown, Download, FileText, Printer, Receipt, Repeat2, X } from 'lucide-react'
import { assess, diagnose } from '../../shared/analysis.ts'
import {preferredCase} from '../../shared/memory.ts'
import { displayValue, fullDate, label, mmdd, num, pct, today, recordKind, unique } from '../../shared/format.ts'
import type { Fact, Id } from '../../shared/types.ts'
import { useDesk } from '../store.tsx'
import { Button, IconButton, Mark } from '../ui.tsx'
import { Type, Prose, Vignette } from '../Type.tsx'
import { Replay,recording,clipSource } from '../Replay.tsx'
import { download } from '../Journal.tsx'
import { sampleRecords } from '../press/Receipt.tsx'
import { Pouch } from '../press/pouch.tsx'
import { pressHeadings } from './letterpress.ts'
import { Material,url } from '../memory/materials.tsx'
import { Cassette } from '../memory/Cassette.tsx'
import { seed } from './bank.ts'
import layout from './passage.css?raw'
import './passage.css'

export function RiverStamp(){
  // Pen engraving for the edge of a case file. Each strand follows the same
  // river at a different depth. Also renders in the offline print edition.
  const r=seed(1224)
  return <svg viewBox="0 0 532 171" fill="none" className="file-river" aria-hidden="true">
    <defs>
      <linearGradient id="sand" x1="0" x2="0" y1="0" y2="1" gradientUnits="objectBoundingBox"><stop stopColor="#f1b16b"/><stop offset="1" stopColor="#f6dca3"/></linearGradient>
      <linearGradient id="airy"><stop stopColor="#215c4b" stopOpacity="0"/><stop offset=".42" stopColor="#217161" stopOpacity=".45"/><stop offset="1" stopColor="#2e6955" stopOpacity=".8"/></linearGradient>
    </defs>
    <circle cx="208" cy="50" r="36" fill="url(#sand)" opacity=".68"/>
    {Array.from({length:20},(_,i)=>{
      const y=24+i*3.75
      return <path key={i} d={`M${r()*117+155} ${y}h${20+r()*119}`} stroke="#fff9e4" strokeWidth={r()*1.9}/>
    })}
    {Array.from({length:4},(_,k)=>{
      const pp=Array.from({length:180},(_,i)=>{
        const x=i*3,y=90+k*12.8-13*Math.sin(x*.022+k*.9)-5.9*Math.sin(x*.051+k*1.8)-3*Math.sin(x*.11+k*3)-r()*3.6
        return (i?'L':'M')+x+' '+y.toFixed(1)
      }).join('')
      return <path key={k} d={pp+'V151H0Z'} fill="url(#airy)" fillOpacity={.12+.054*k}/>
    })}
    {Array.from({length:39},(_,i)=><path key={i} d={`M-22 ${105+i*1.65} C96 ${100+i*2},132 ${166+.3*i},239 ${120+i*1.4} S414 ${138+i*.23},562 ${104+i*1.28}`} stroke="url(#airy)" strokeWidth={.59} opacity={.4+i*.01}/>)}
    <g stroke="#266959" strokeLinecap="round" strokeWidth="1.36" opacity=".78">
      <path d="M145 57q9 -1 13 5q2 -5 10 -8M175 70q7 0 9 3q3 -4 8 -5M164 46q5 0 7 3q1 -4 7 -5"/>
    </g>
  </svg>
}
async function dataURI(blob:Blob){
  return new Promise<string>((ok,no)=>{
    const r=new FileReader()
    r.onload=()=>ok(String(r.result));r.onerror=no;r.readAsDataURL(blob)
  })
}

// The export remains a self-contained document with no scripts. Put every
// native player beside the fact it supports, including a second buyer.
function VoiceSlip({org,slot,when,corrected}:{org:string,slot:'main'|'peer',when:string,corrected:boolean}){
  const id='voice'+useId().replace(/\W/g,'')
  return <figure className="play-voucher" data-clip={slot}>
    <svg aria-hidden="true" fill="none" viewBox="-3 -3 163 136">
      <Material id={id}/>
      <ellipse cx="82" cy="104" rx="65" ry="17" fill={url(id+'shade')} opacity=".47"/>
      <Cassette id={id} playhead={.14}/>
    </svg>
    <figcaption><b>{org} · {corrected?'校订前的原话':'回访原话'}</b><span>{when}　演练合成录音</span></figcaption>
  </figure>
}
export function Passage({sid,inquiry}:{sid:Id,inquiry?:Id}){
  const {b,show,back,toast,go}=useDesk()
  const [preparing,setPreparing]=useState(false)
  const page=useRef<HTMLElement>(null)
  const a=assess(b,sid)
  const q=preferredCase(b,sid,a.pilot?.inquiry??a.result?.inquiry??inquiry)
  const d=diagnose(a)
  const original=q?.versions[0]
  const trial=a.result,impact=a.impact,purchase=a.purchase
  const orgName=(id?:Id)=>b.orgs.find(o=>o.id===id)?.name
  const source=purchase?.expected??a.rows.find(r=>r.open.fact?.interview)?.open.fact
  const interview=b.interviews.find(i=>i.id===source?.interview)
  const line=interview?.lines.find(l=>l.speaker==='company'&&!l.cut&&l.text.includes(source?.quote??''))
  const proof=purchase?.invoice
  const orders=purchase?.orders
  const later=orders&&orders.stage!=='empty'
  const peer=orders?.cross,peerLine=peer?recording(b,peer.f):undefined
  const jobs=trial?.participants&&trial.outcome?.deliveries&&a.s.name==='食品包装'?sampleRecords(b,trial,true):[]
  const title=later?orders.title:a.verdict==='hold'&&impact?(purchase?.n===0?'样品过关，订单还没来':!impact.quality||!impact.met?'先查交付，再定扩产':!impact.withinBudget?'先复核支出，再扩大试单':!impact.enough?'样品已过关，继续补样本':!purchase?'试单有进展，再看稳定性':purchase?.n!=null?'首单已落地，接着看复购':'样品已过关，跟紧第一单'):a.title
  const scale=original?.load!=null&&a.load!=null&&original.load!==a.load
  const meet=a.actions.find(t=>t.kind==='meet'&&t.inquiry===q?.id)
  const clue=source?a.rows.find(i=>i.org.id===source.org):undefined
  const lineDescription=source?.correction?orgName(source.org)+'的年可转单量经'+source.actor+'校订，从初记 '+displayValue({...source,value:source.correction.prior},a.s)+' 改按 '+displayValue(source,a.s)+'，待核实。':
    source&&clue?.gross.n!=null?orgName(source.org)+'的 '+num(clue.gross.n)+' '+a.s.unit+' 外协里，'+(clue.bound.n?'客户指定 '+num(clue.bound.n)+' '+a.s.unit+'，':'')+'年可转 '+num(Number(source.value))+' '+a.s.unit+'。':source?orgName(source.org)+'记录年可转 '+displayValue(source,a.s)+'。':''
  const next=a.actions.find(t=>t.id===a.pilot?.id)??a.actions.findLast(t=>t.status==='open'&&t.kind!=='meet'&&(t.followTrial||t.title===orders?.task||t.kind==='monitor'||t.kind==='upgrade'))
  const branch=later?orders.next:impact?.check?impact.check.details:purchase?.n===0?'向采购方核实报价、账期与供应商准入条件，查清尚未发生采购的原因。':purchase?.n!=null?'查下一张采购单。再留一轮旺季交期和验收记录，核实本地服务能否持续。':purchase?'向'+purchase.org.name+'核对首张本地采购单。年可转 '+purchase.amount+' 仍是意向量。':!impact?.quality&&trial?'向服务方核实未通过的样品和返工工时，再评估技改。':d.action+'。'
  const contacts=trial?.participants?.map(orgName).filter(Boolean).join('、')
  const firms=trial?.participants?.length??a.slow.length
  const atGlance=later?orders.amount:purchase?.n!=null?(purchase.n===0?'尚未转单':num(purchase.n)+' '+a.s.unit):purchase?'待核实':impact?.quality?'已验收':'需复核'
  const refs=unique([...(source?[source.id]:[]),...(proof?[proof.id]:[]),...(orders?.refs??[]),...(trial?.refs??[]),...(original?.refs??[]),...a.relevant])
  const facts=refs.map(k=>b.facts.find(f=>f.id===k)).filter((f):f is Fact=>!!f)
  const buttons=<>
    <Button size="sm" kind="link" onClick={()=>show({type:'thread',sid,inquiry:q?.id})}>按过程回看</Button>
    <Button kind="quiet" size="sm" onClick={()=>show({type:'brief',inquiry:q?.id})}><FileText size={16}/>完整会商单</Button>
    <Button kind="border" className="give-packet" icon={<Repeat2 size={16}/>} onClick={()=>show({type:'relay',sid,inquiry:q?.id})}>当面交接</Button>
    <Button kind="border" icon={<Printer size={16}/>} onClick={()=>window.print()}>打印</Button>
    <Button icon={<Download size={16}/>} loading={preparing} onClick={exportFile}>导出交接页</Button>
  </>
  async function exportFile(){
    if(!page.current)return
    setPreparing(true)
    try{
      const node=page.current.cloneNode(true) as HTMLElement
      const canvases=[...page.current.querySelectorAll('canvas')]
      node.querySelectorAll('canvas').forEach((canvas,i)=>{
        const img=document.createElement('img')
        img.src=canvases[i].toDataURL('image/webp',.91);img.alt=canvas.getAttribute('aria-label')??''
        canvas.replaceWith(img)
      })
      for(const im of node.querySelectorAll('img')){
        if(!im.src.startsWith('data:')&&new URL(im.src).origin===location.origin)im.src=await dataURI(await (await fetch(im.src)).blob())
      }
      for(const el of node.querySelectorAll('button'))el.remove()
      for(const el of node.querySelectorAll('.pen-run,.fine-ink'))el.replaceWith(...el.childNodes)
      let noAudio=false
      const voices=[{l:line,slot:'main',who:orgName(source?.org)},{l:peerLine,slot:'peer',who:peer?.source}]
      for(const {l,slot,who} of voices)if(b.demo&&l?.clip&&['recorded','live'].includes(l.kind)){
        const src=clipSource(b.id,l.clip)
        try{
          const res=await fetch(src)
          if(!res.ok)throw new Error()
          const player=document.createElement('audio')
          player.controls=true;player.preload='metadata'
          player.setAttribute('aria-label',(who??'企业')+'回访 · 演练合成录音')
          player.src=await dataURI(await res.blob())
          const block=node.querySelector('.play-voucher[data-clip="'+slot+'"]')
          if(!block)throw new Error()
          block.append(player)
        }catch{noAudio=true}
      }
      for(const block of node.querySelectorAll('.play-voucher')){
        if(!block.querySelector('audio'))block.remove()
      }
      const text='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; media-src data:; img-src data:"><title>梦泽 · 事项交接</title><style>'+layout+'</style></head><body class="passage-alone">'+node.outerHTML+'</body></html>'
      download('梦泽-'+b.area+'-'+a.s.name+'交接-'+today()+'.html',pressHeadings(text))
      toast(noAudio?'已导出文字与样品，合成录音不可用':'已导出交接页，可离线打开')
    }catch{toast('导出未完成，可先打印留存',true)}
    finally{setPreparing(false)}
  }
  return <section className="passage-window">
    <div className="passage-scroll scrollable">
      <article className="passage" ref={page}>
        <div className="passage-head">
          <RiverStamp/>
          <div className="passage-from"><Mark size={27}/>梦泽<span>/</span>{b.area}<span>·</span>{a.s.name}</div>
          <h1><Type>{title}</Type></h1>
          <div className="for-next"><span><Type>给下一位经办人　·　{b.owner} 整理</Type></span><time><Type>{fullDate(today())}</Type></time></div>
          {jobs.length?<div className="passage-gifts">{jobs.slice(0,3).map(r=><Pouch key={r.org} job={{id:r.org,style:r.style,name:r.name,title:r.title,active:true}}/>)}</div>:<Vignette s={a.s} className="passage-gifts"/>}
        </div>
        <div className="passage-body">
          <div className="passage-score">
            <div><span><Type>订单覆盖率</Type></span><strong>{scale&&<><s>{pct(original!.load)}</s> → </>}{pct(a.load)}</strong></div>
            <div><span><Type>{a.s.process}平均用时</Type></span><strong>{impact?.baseline!=null&&<><s>{num(impact.baseline)} 天</s> → </>}{num(trial?.outcome?.days??a.waitAvg,2)} 天</strong></div>
            <div><span><Type>{later?'累计本地采购':purchase?'首笔本地采购':'试单情况'}</Type></span><strong><Type>{atGlance}</Type></strong></div>
          </div>
          <ol className="passage-route">
            <li><b><Type>原计划</Type></b><div>
              <p><Prose>{meet?'与'+(a.lead?.name??'项目方')+'谈'+a.s.line+'。':q?.question??'研判'+a.s.line+'的引进条件。'}{original?.load!=null?'当时按 '+num(original.volume)+' '+a.s.unit+' 估算，覆盖率 '+pct(original.load)+'，约谈门槛 '+pct(original.gate)+'。':''}</Prose></p>
              {q&&<button onClick={()=>go('cases',q.id)}>查看研判</button>}
            </div></li>
            <li><b><Type>{interview?'回访后':'复核后'}</Type></b><div>
              <p><Prose>{lineDescription}{a.title}。{a.deficit!=null&&a.deficit>0&&a.verdict==='hold'?'距约谈线还差 '+num(a.deficit)+' '+a.s.unit+'。':a.support+'。'}</Prose></p>
              {line&&<Replay line={line}/>}
              {line?.clip&&source&&<VoiceSlip slot="main" org={orgName(source.org)??'企业'} when={mmdd(source.date)} corrected={!!source.correction}/>}
            </div></li>
            {trial&&impact&&<li><b><Type>试单结果</Type></b><div><p><Prose>{contacts||firms+' 家企业'}参与{trial.title}。{trial.outcome!.pass} / {trial.outcome!.count} 批通过验收，{impact.met?'达到':'未达到'} {num(impact.goal)} 天交期目标。{impact.withinBudget?'':'实际支出超过预算。'}</Prose></p>
              <button onClick={()=>show({type:'task',id:trial.id})}>查看回单</button>
            </div></li>}
            {proof&&<li><b><Type>首单核查</Type></b><div><p><Prose>{later?(purchase?.org.name??'采购方')+(purchase?.n?'首笔本地采购 '+num(purchase.n,3)+' '+a.s.unit+'。只核实下单量，首单签收时间待核。':'首次核查尚未下单。'):<>{purchase?.org.name}，{proof.quote}</>}</Prose></p><button onClick={()=>show({type:'evidence',id:proof.id})}>采购凭证</button></div></li>}
            {later&&<li><b><Type>{orders.none?'后续核查':'后续签收'}</Type></b><div><p><Prose>{orders.desc}</Prose></p><button onClick={()=>show({type:'orders',sid:a.s.id,inquiry:q?.id})}>查后续凭证</button></div></li>}
            {peer&&<li><b><Type>交叉核查</Type></b><div><p><Prose>{peer.source} · {recordKind(peer.f)}“{peer.words}”</Prose></p>
              {peerLine&&<Replay line={peerLine}/>}{peerLine?.clip&&<VoiceSlip slot="peer" org={peer.source} when={mmdd(peer.f.date)} corrected={!!peer.f.correction}/>}</div></li>}
          </ol>
          <div className="passage-todo">
            <div><b><Type>{next?'接着办':'下一步'}</Type></b>{next&&<span>{next.owner} · {mmdd(next.due)} 前{next.status==='paused'?' · 暂停':''}</span>}</div>
            <p><Prose>{next?next.title+'。'+next.note:branch}</Prose></p>
            {next&&<button onClick={()=>show({type:'task',id:next.id})}>查看安排</button>}
          </div>
          <details className="passage-sources"><summary>依据与记录　{facts.length} 条 <ChevronDown size={14}/></summary>
            <section>
              {line&&<blockquote>“{line.text}”　{source?.source}</blockquote>}
              {trial&&<div className="passage-citation"><b>试单记录 · {mmdd(trial.outcome!.at)}</b><p>{trial.outcome?.summary}</p></div>}
              {facts.map(f=><div className="passage-citation" key={f.id}><b>{orgName(f.org)} · {label(f.metric,a.s)}　{displayValue(f,a.s)}</b><button onClick={()=>show({type:'evidence',id:f.id})}>来源</button><p>{f.source}　{f.date}　{recordKind(f)}　{f.scope}</p><p>{f.quote}</p>{f.correction&&<p>{f.actor}校订　{displayValue({...f,value:f.correction.prior},a.s)} → {displayValue(f,a.s)}{f.correction.note?'　'+f.correction.note:''}</p>}</div>)}
            </section>
          </details>
        </div>
      </article>
    </div>
    <IconButton label="关闭交接页" onClick={back}><X size={20}/></IconButton>
    <footer>{buttons}</footer>
  </section>
}
