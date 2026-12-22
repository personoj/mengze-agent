import {useId} from 'react'
import {Truck} from 'lucide-react'
import type {Assessment} from '../../shared/analysis.ts'
import {mmdd,num,recordKind} from '../../shared/format.ts'
import {useDesk} from '../store.tsx'
import {FactReplay} from '../Replay.tsx'
import {Type} from '../Type.tsx'
import {Pouch} from '../press/pouch.tsx'
import {ProductMark} from '../model/ProductMark.tsx'
import {sampleRecords} from '../press/Receipt.tsx'
import './bench.css'

function Folder({lines,topic}:{lines?:string[],topic?:string}){
  const id='foil'+useId().replace(/\W/g,'')
  const ok=!!lines
  const url=(k:string)=>'url(#'+id+k+')'
  const left=ok?'#187261':'#a15928',dark=ok?'#153e38':'#673f21'
  return <svg className="peer-slip" viewBox="-12 -12 174 163" aria-hidden="true" fill="none" strokeLinejoin="round">
    <defs>
      <linearGradient id={id+'board'} x1=".18" y1=".06" x2=".77" y2="1">
        <stop stopColor={dark}/><stop offset=".15" stopColor={ok?'#4a9a7f':'#e1b170'}/><stop offset=".76" stopColor={left}/><stop offset="1" stopColor={dark}/>
      </linearGradient>
      <linearGradient id={id+'paper'} x1="0" y1=".1" x2=".9" y2=".75">
        <stop stopColor="#cec9b0"/><stop offset=".14" stopColor="#fbf6e4"/><stop offset=".52" stopColor="#fffdf0"/><stop offset="1" stopColor="#eee8d0"/>
      </linearGradient>
      <linearGradient id={id+'wire'} x1=".35" x2=".37" y1="0" y2="1">
        {['#5f4321','#f2c776','#986830','#f2cb79','#a67230','#654520'].map((s,i)=><stop key={i} offset={i/5} stopColor={s}/>)}
      </linearGradient>
      <pattern id={id+'grid'} width="3" height="3" patternUnits="userSpaceOnUse"><path d="M0 1H3M1 0V3" stroke="#fcf5d6" strokeWidth=".45" opacity=".54"/></pattern>
      <path id={id+'page'} d="M30 9H136l-.7 72q-.1 23-2.3 47L29 130Z"/>
      <path id={id+'lip'} d="M18 86h40l11 9h72l-3.5 36q-.3 6-6 6H20q-6 0-5-7Z"/>
    </defs>
    <path d="M18 18h32l13 6h74q3 0 3 6v98q0 9-8 9H17Z" stroke={dark} strokeWidth="3" fill={url('board')}/>
    <path d="M21 22h28l12 6h75" stroke="#f9db96" strokeWidth="1"/>
    {[0,1,2].map(n=><use key={n} href={'#'+id+'page'} fill={n===2?url('paper'):'#f3ecd0'} transform={`translate(${-6+n*2} ${3*n-8}) rotate(${n*3-6} 61 86)`} stroke="#b9b098" strokeWidth="1"/> )}
    <path d="M38 34h86M39 37h86M38 75h85" stroke="#87a395" strokeWidth=".9"/>
    <text x="81" y="26" fontSize="14" fontWeight="660" fill={dark} textAnchor="middle" letterSpacing=".7">{ok?'采购凭证':topic}</text>
    {ok?<>{lines!.slice(-2).map((line,j)=><g key={j} transform={`translate(0 ${44+j*17})`}>
      <path d="M42 7H61M42 4H56" stroke="#b6bca6" strokeWidth="1.9"/>
      <text x="65" y="10" fontSize="14" fill="#2c594b" fontWeight="700">{line}</text>
      <path d="M110 4l4 4 7-8" stroke="#0c7160" strokeWidth="2.6" strokeLinecap="round"/>
    </g>)}</>:<g stroke="#ae733d">
      <rect x="43" y="45" width="70" height="23" rx="4" strokeDasharray="4 3" strokeWidth="1.25"/>
      <path d="M70 56h16M78 49v14" strokeWidth="1.65"/>
    </g>}
    <path d="M42 80h60" stroke="#b4a678" strokeWidth="2"/>
    <g transform="translate(35 13) rotate(-14)">
      <path d="M16 11V-4q0-6-6-6T4-3v25q0 7 5 7t5-7V3q0-4-3-4T8 4v15" stroke="#695834" strokeWidth="3.8" strokeLinecap="round"/>
      <path d="M16 11V-4q0-6-6-6T4-3v25q0 7 5 7t5-7V3q0-4-3-4T8 4v15" stroke={url('wire')} strokeWidth="2.3" strokeLinecap="round"/>
    </g>
    <path d="M20 81h40l10 9h70v42H20Z" fill="#4b4623" opacity=".13"/>
    <use href={'#'+id+'lip'} fill={url('board')} stroke={dark} strokeWidth="2.2"/>
    <use href={'#'+id+'lip'} fill={url('grid')} opacity=".58"/>
    <path d="M21 91h34l12 9h69M20 131h113" stroke="#ffe0a1" strokeWidth="1.2" strokeDasharray="4 1.6" opacity=".77"/>
    <g transform="translate(96 107) rotate(-4)">
      <rect x="-2" y="1" width="34" height="19" rx="2.6" stroke="#443a2a" fill={url('wire')}/>
      <rect x=".3" y="3.3" width="29.5" height="14.3" rx="1.7" stroke="#8e6c42" fill="#faf1d3"/>
      <text x="15" y="14.7" fontSize="12.6" fontWeight="700" fill={dark} textAnchor="middle">{ok?'已核':'待核'}</text>
    </g>
  </svg>
}

export function Bench({a,back}:{a:Assessment,back:()=>void}){
  const {b,show}=useDesk()
  const p=a.purchase!,orders=p.orders!,x=orders.cross!,trial=a.result!,s=a.s
  const sample=sampleRecords(b,trial,true)
  const member=sample.find(j=>j.org===x.peer.id)
  const first=sample.find(j=>j.org===p.org.id)
  const proof=()=>show({type:'evidence',id:x.f.id})
  const left=()=>show({type:'orders',sid:s.id,inquiry:trial.inquiry})
  const bags=s.name==='食品包装'
  const pair=[
    {org:p.org,job:first,open:left,label:orders.count+' 笔采购，共 '+orders.amount,confirmed:true,topic:'采购凭证'},
    {org:x.peer,job:member,open:proof,label:x.closed?'核查已有反馈':x.noOrder?'企业称尚未下单':x.placed?'企业称已下单':'采购仍待核实',confirmed:false,topic:x.topic}
  ]
  const title=x.noOrder?'都按时交样，第二家为何没下单？':'同一轮试单，两家的采购进展'
  return <>
    <div className="row spread result-eyebrow">
      <span className="kicker row"><i className="pulse"/><Type>同批试单 · 交叉核查</Type></span>
      <button onClick={back}><Truck size={15}/><Type>看旺季交付</Type></button>
    </div>
    <h2 className="peer-title"><Type>{title}</Type></h2>
    <p><Type>{p.org.name}有采购凭证。{x.source}的反馈单独记录，先看{x.topic}。</Type></p>
    <div className="peer-bench">
      {pair.map((r,i)=><button className={'peer-buy '+(i?'pending':'cleared')} key={r.org.id} onClick={r.open} aria-label={'回查'+r.org.name+'的'+r.topic}>
        <div className="peer-tag"><b><Type>{r.org.name}</Type></b>{r.job&&<span><Type>{num(r.job.days)} 天交样</Type></span>}</div>
        <div className="peer-still">
          <Folder lines={!i?[orders.start,...orders.positive.map(w=>w.order.quantity)].filter(n=>n>0).map(n=>num(n)+' '+s.unit):undefined} topic={r.topic}/>
          <div className="peer-pouch">{bags&&r.job?<Pouch job={{id:r.job.org,name:r.job.name,title:r.job.title,style:r.job.style,active:true}}/>:<ProductMark sector={s} index={i} size={83}/>}</div>
        </div>
        <div className="peer-read"><Type>{r.label}</Type></div>
      </button>)}
    </div>
    <div className="peer-quote">
      <div><button onClick={proof}><Type>{x.source} · {recordKind(x.f)}　{mmdd(x.f.date)}</Type></button><FactReplay f={x.f}/></div>
      <p><Type>{x.f.correction?'校订后记为“'+x.words+'”':'“'+x.words+'”'}</Type></p>
    </div>
  </>
}
