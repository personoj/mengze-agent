import {useEffect,useMemo,useRef,useState} from 'react'
import {ArrowRight,CalendarDays,FolderOpen,Repeat2,X} from 'lucide-react'
import type {Transfer} from '../../shared/relay.ts'
import {receiptFor,transferOffer,unwrap} from '../../shared/relay.ts'
import {fullDate,mmdd,time} from '../../shared/format.ts'
import type {Chapter} from '../../shared/memory.ts'
import {assess} from '../../shared/analysis.ts'
import {Button,IconButton,CallButton,Badge,Mark} from '../ui.tsx'
import {Type,Prose} from '../Type.tsx'
import {useDesk} from '../store.tsx'
import {materialSound,SoundButton} from '../sounds.tsx'
import {FactReplay,recording} from '../Replay.tsx'
import {Envelope} from './Envelope.tsx'
import './relay.css'

function Seal({from,to}:{from:string,to:string}){
  return <div className="transfer-path">
      <span className="monogram"><Type>{from.slice(0,1)}</Type></span>
      <b><Type>{from}</Type></b><ArrowRight size={16}/>
      {to?<><span className="monogram received"><Type>{to.slice(0,1)}</Type></span><b><Type>{to}</Type></b></>:<span className="muted">待填写</span>}
  </div>
}
export function ContinueTransfer({slip}:{slip:Transfer}){
  const {b,show,go}=useDesk()
  const task=b.actions.find(k=>k.id===slip.action)
  const later=assess(b,slip.sid).purchase?.orders
  const owned=task?.status==='open'&&task.owner===b.owner&&slip.to===b.owner
  const ask=owned&&b.demo&&later?.stage==='stayed'&&!later.cross&&task?.org===later.who.id&&task.kind==='verify'
  if(ask)return <CallButton org={later.who.id} topic={later.ask} inquiry={slip.inquiry} task={task.id}>{'回访'+later.who.name}</CallButton>
  if(!task)return <Button onClick={()=>go('insight',slip.sid,slip.inquiry)}>回到产业观察</Button>
  const wording=task.followTrial?'核对首笔采购':task.repeatOf?'核对采购与签收':task.kind==='pilot'?'跟进试单':'跟进这件事'
  return <Button onClick={()=>show({type:'task',id:slip.action,report:owned&&!!(task.followTrial||task.repeatOf)})}>
    {owned?wording:task.status==='done'?'看后续结果':'看当前分工'}
  </Button>
}
export function TransferLink({slip}:{slip:Transfer}){
  const {show}=useDesk()
  return <Button kind="link" onClick={()=>show({type:'relay',sid:slip.sid,received:slip.id})}><FolderOpen size={17}/>打开交接袋</Button>
}
export function Relay({sid,inquiry,received,fresh=false}:{sid:string,inquiry?:string,received?:string,fresh?:boolean}){
  const {b,busy,back,go,show,save}=useDesk()
  const offer=useMemo(()=>!received?transferOffer(b,sid,inquiry):undefined,[b,sid,inquiry,received])
  const receipt=received?b.handoffs?.find(t=>t.id===received):undefined
  const [to,name]=useState(()=>receipt?.to??(b.demo?b.owner==='许青禾'?'林知衡':'许青禾':''))
  const [note,say]=useState(()=>receipt?.note??offer?.note??'')
  const [item,choose]=useState(-1)
  const [head,wind]=useState(0)
  const [play,setPlay]=useState(0)
  const sector=b.sectors.find(s=>s.id===sid)!
  const chapters=useMemo(()=>(receipt?.items??offer?.items??[]).map(c=>unwrap(b,c)),[receipt,b,offer])
  const at=chapters[item]
  const actual=receipt?.from??b.owner
  const title=receipt?.task??offer?.next.title??''
  const due=receipt?.due??offer?.next.due
  const right=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    if(!receipt||!fresh||matchMedia('(prefers-reduced-motion:reduce)').matches)return
    materialSound.cue('unseal')
  },[received,fresh])
  function dismiss(){if(fresh)go('today');else back()}
  async function handover(){
    if(!offer||busy||!to.trim()||to.trim()===b.owner)return
    materialSound.ready()
    const stored=await save({type:'handover',sid,inquiry:offer.q?.id,to:to.trim(),note:note.trim(),title:offer.next.title,existing:offer.existing?.id})
    if(!stored?.handoffs?.length)return
    show({type:'relay',sid,received:stored.handoffs.at(-1)!.id,fresh:true},true)
  }
  const select=(n:number)=>{
    const after=chapters[n]
    materialSound.cue(after.kind==='call'?'latch':'sheet',n)
    wind(0)
    if(n===item){choose(-1);return}
    choose(n)
    if(after.kind==='call'&&materialSound.allowed())setPlay(k=>k+1)
    if(right.current)right.current.scrollTo({top:0,behavior:'smooth'})
  }
  const moment=(chapter:Chapter)=>{
    const f=chapter.fact
    const voice=f&&recording(b,f)
    const target=chapter.action
    const history=()=>show({type:'thread',sid,inquiry:receipt?.inquiry})
    const source=()=>target&&chapter.kind==='pilot'?show({type:'task',id:target.id}):f?show({type:'evidence',id:f.id}):target?show({type:'task',id:target.id}):history()
    return <div key={chapter.id} className="packet-picked" aria-live="polite">
      <button className="packet-caption" onClick={()=>choose(-1)}><Type>交接时的{chapter.tab}</Type><span>{mmdd(chapter.at)}</span><X size={14}/></button>
      <b><Type>{chapter.heading}</Type></b>
      <p><Type>{f&&voice&&!f.correction?'“'+f.quote+'”':chapter.text}</Type></p>
      <div className="packet-links">
        {voice&&<FactReplay key={play} f={f} auto={!!play&&materialSound.allowed()} onFrame={wind} onRelease={()=>wind(0)}/>}
        <button onClick={source}><Type>{chapter.kind==='pilot'?'查看回单':f?'回查原始依据':'按过程回看'}</Type></button>
      </div>
    </div>
  }
  if(!offer&&!receipt)return <section className="relay-window missing">
    <div><Type>这件事已有其他同事负责，先核对当前分工。</Type></div>
    <Button onClick={back}>返回交接页</Button>
  </section>
  const archived=!!receipt&&receiptFor(b)?.id!==receipt.id
  return <section className={'relay-window'+(receipt?' receiving':' preparing')}>
    <div className="relay-view">
      <div className="relay-identity"><Mark size={25}/><Type>{b.area}　/　{sLabel(sector.name)}</Type></div>
      <Envelope open={!!receipt} s={sector} area={b.area} chapters={chapters} selected={item} choose={select} from={actual} to={to.trim()} playhead={head}/>
      <div className="envelope-caption">
        <Type>{receipt?(at?'再点一下，回到留言':'取一张，回看当时的记录'):'交接袋里有 '+chapters.length+' 份记录'}</Type>
      </div>
    </div>
    <div className="relay-panel">
      <div className="packet-title"><div className="row"><Type>{receipt?archived?'交接存根':'已接手':'当面交接'}</Type>
        <Badge tone={b.demo?'gold':'muted'}>{b.demo?'本机演练':'本机档案'}</Badge></div>
        <div className="row"><SoundButton/><IconButton label="关闭交接袋" onClick={dismiss}><X size={18}/></IconButton></div>
      </div>
      <div className="relay-content scrollable" ref={right}>
        {receipt?<div className="receiving-paper">
          <Seal from={actual} to={to}/>
          <p className="when"><Type>{fullDate(receipt.at)}　{time(receipt.at)} 交接</Type></p>
          <div className="receipt-next">
            <span><Type>{archived?'交接时的任务':'接下来'}</Type></span>
            <h2><Type>{title}</Type></h2>
            <span><CalendarDays size={14}/><Type>{fullDate(receipt.due)} 前</Type></span>
          </div>
          {at?moment(at):<div className="packet-note">
            <b><Type>{note?actual+'的留言':'交接时的安排'}</Type></b>
            <p><Type>{note||title}</Type></p>
            <button onClick={()=>show({type:'thread',sid,inquiry:receipt.inquiry})}><Type>按过程回看</Type></button>
          </div>}
        </div>:<>
          <h2><Type>下一步交给谁？</Type></h2>
          <p className="relay-explain"><Prose>确认后，这份地区档案会切换经办人。只交接下面这一件事。</Prose></p>
          <div className="packet-job">
            <b><Type>{title}</Type></b>
            <span><Type>{offer?.existing?'沿用原待办':'新建待办'}　·　{due&&mmdd(due)} 前</Type></span>
          </div>
          <label className="recipient-row"><span><Type>接手人</Type></span>
            <input value={to} maxLength={36} onChange={e=>name(e.target.value)} onFocus={e=>e.target.select()} placeholder="填写接手人姓名" autoComplete="off" aria-label="接手人"/>
          </label>
          <label className="recipient-note"><span><Type>给下一位的留言</Type></span>
            <textarea rows={3} maxLength={320} aria-label="交接留言" value={note} onChange={e=>say(e.target.value)} placeholder="还有什么需要留意？"/>
          </label>
        </>}
      </div>
      <div className="relay-bottom">
        {receipt?<><Button kind="quiet" onClick={dismiss}>{fresh?'回到今日':'收好交接袋'}</Button><ContinueTransfer slip={receipt}/></>:
          <><Button kind="quiet" onClick={back}>取消</Button>
          <Button disabled={busy||!to.trim()||to.trim()===b.owner} icon={<Repeat2 size={16}/>} onClick={handover} loading={busy}>{to.trim()===b.owner?'请更换接手人':'确认交接并切换'}</Button></>}
      </div>
    </div>
  </section>
}
const sLabel=(s:string)=>s.length<13?s:s.slice(0,12)+'…'
