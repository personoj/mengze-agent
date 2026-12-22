import {useId} from 'react'
import {num} from '../../shared/format.ts'
import type {Assessment} from '../../shared/analysis.ts'
import {useDesk} from '../store.tsx'
import {Type} from '../Type.tsx'

export function Delay({row,process}:{row:Assessment['slow'][number],process:string}){
  const id='clock'+useId().replace(/\W/g,'')
  const {show}=useDesk()
  const p=Math.min(row.target/Math.max(.001,row.current),1)
  const theme=(color:string)=>'url(#'+id+color+')'
  const pos=(deg:number,r:number)=>{const angle=(deg-90)*Math.PI/180;return [(r*Math.cos(angle)).toFixed(2),(r*Math.sin(angle)).toFixed(2)].join(' ')}
  const arc=(r:number,from:number,to:number)=>'M'+pos(from,r)+' A'+r+' '+r+' 0 '+(to-from>180?1:0)+' 1 '+pos(to,r)
  const start=-138,end=138,goal=start+p*(end-start)
  const rings=row.current>0&&Number.isInteger(row.current)&&row.current<=31?row.current:20
  const more=num(row.delta,2)
  return <button className="delay-watch" aria-label={row.org.name+process+'多等'+more+'天，查看依据'} title={'目标 '+num(row.target)+' 天，实际 '+num(row.current)+' 天'}
    onClick={()=>show({type:'calculation',proof:{title:row.org.name+' · '+process+'等待',value:'多等 '+more+' 天',expression:'实际 '+num(row.current,2)+' 天 − 期望 '+num(row.target,2)+' 天 = '+more+' 天',note:'按这家企业自己的交期预期比较。当前只统计已有同口径数据且超过预期的企业。',refs:row.refs}})}>
    <svg key={row.org.id} viewBox="-54 -65 108 117" aria-hidden="true" fill="none">
      <defs>
        <linearGradient id={id+'gold'} x1=".25" y1=".12" x2=".77" y2=".96">
          {['#a27338','#e7c37c','#ffedbd','#b67b39','#89582b','#f1ce85','#fff3cf','#ab7942','#98682c'].map((c,i)=><stop key={i} offset={i/8} stopColor={c}/>)}
        </linearGradient>
        <radialGradient id={id+'face'} cy=".59" r=".67"><stop stopColor="#fffff5"/><stop offset=".77" stopColor="#fbf3df"/><stop offset=".96" stopColor="#c9b390"/></radialGradient>
      </defs>
      <g transform="rotate(32)">
        <rect x="-6" y="-56" width="12" height="14" rx="1.2" fill={theme('gold')} stroke="#6a512c"/>
        <rect x="-9" y="-59" width="18" height="7" rx="2" fill={theme('gold')} stroke="#725334"/>
        {[-6,-3,0,3,6].map(x=><path d={`M${x} -58v5.6`} key={x} stroke="#987141" strokeWidth=".9"/>)}
      </g>
      <rect x="-5.8" y="-55" width="11.6" height="12" fill={theme('gold')} stroke="#796138"/>
      <rect x="-11.5" y="-61" width="23" height="9" rx="2.8" fill={theme('gold')} stroke="#87643a"/>
      <circle r="47" fill="#897144" stroke="#927249"/>
      <circle r="46.6" fill={theme('gold')} cy="-.9"/>
      <circle r="43.7" fill="#32554b" stroke="#fff5d4" strokeWidth="1.4"/>
      <circle r="39.85" fill={theme('face')} stroke={theme('gold')} strokeWidth="2.4"/>
      <g key={goal} className="watch-fill">
        {p>.001&&<path d={arc(32,start,goal)} stroke="#37917b" pathLength={1} strokeWidth="6.5"/>}
        {p<.999&&<path d={arc(32,goal,end)} stroke="#d98a40" pathLength={1} strokeWidth="6.5"/>}
      </g>
      {Array.from({length:rings+1},(_,i)=><path key={i} d="M0 -37V-33" transform={`rotate(${start+i/rings*(end-start)})`} stroke="#56482b" opacity=".7" strokeWidth="1.1"/>)}
      <g transform={`rotate(${goal})`}><path d="M0 -39L4 -30L0 -24L-4 -30Z" fill="#1c4a3b" stroke="#fff" strokeWidth="1.2"/></g>
      <text x="0" y="7" textAnchor="middle" fill="#80522b" fontWeight="700" fontSize={more.length>3?15:23}>{'+'+more}</text>
      <text x="0" y="25" textAnchor="middle" fontWeight="600" fill="#5a695c" fontSize="14">天</text>
      <circle cy="35" r="1.9" fill="#a17d42"/>
      <path d="M-34 -21Q-5 -46 21 -32Q-21 -27 -36 -4Z" fill="#fff" opacity=".23"/>
    </svg>
    <strong><Type>{process}等待</Type></strong>
  </button>
}
