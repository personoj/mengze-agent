import {useId,useState} from 'react'
import {ArrowRight,ChevronLeft,ChevronRight,FileSearch2,History} from 'lucide-react'
import {evolution} from '../../shared/evolution.ts'
import type {Observation} from '../../shared/types.ts'
import {mmdd,time} from '../../shared/format.ts'
import type {Assessment} from '../../shared/analysis.ts'
import {Cassette} from '../memory/Cassette.tsx'
import {JournalBook} from '../memory/Papers.tsx'
import {Material,url} from '../memory/materials.tsx'
import {DeskDate} from '../model/Tearoff.tsx'
import {Type} from '../Type.tsx'
import {Badge,Button,IconButton,Sources} from '../ui.tsx'
import {FactReplay, recording} from '../Replay.tsx'
import {materialSound} from '../sounds.tsx'
import {useDesk} from '../store.tsx'
import './updates.css'

export function Updates({a,rows}:{a:Assessment,rows:Observation[]}){
  const {show,b}=useDesk()
  const [index,turn]=useState(0)
  const [sources,list]=useState(false)
  const current=Math.min(index,rows.length-1)
  const entry=rows[current],prior=rows[current+1]
  const detail=evolution(b,entry,prior)
  const task=b.actions.find(t=>t.id===entry.action)
  const source=detail.source
  const clip=source&&recording(b,source)
  const tape=clip?.clip
  const [progress,set]=useState(0)
  const id='update'+useId().replace(/\W/g,'')
  const open=()=>source?show({type:'evidence',id:source.id}):task?show({type:'task',id:task.id}):list(!sources)
  const switchTo=(i:number)=>{
    materialSound.cue('sheet',i%5)
    turn(i);set(0);list(false)
  }
  const target=source?'查看这次的原始记录':task?'查看行动':'展开依据'
  return <section className="paper strategy-log">
    <div className="update-title">
      <h2><Type>策略如何变化</Type></h2>
      <div className="update-page">
        <IconButton label="上一次产业观察" disabled={current>=rows.length-1} onClick={()=>switchTo(current+1)}><ChevronLeft size={16}/></IconButton>
        <span>{rows.length-current} / {rows.length}</span>
        <IconButton label="下一次产业观察" disabled={!current} onClick={()=>switchTo(current-1)}><ChevronRight size={16}/></IconButton>
        <i/>
        <button onClick={()=>show({type:'thread',sid:a.s.id,inquiry:a.result?.inquiry})}><History size={15}/><Type>按过程回看</Type></button>
      </div>
    </div>
    <div key={entry.id} className="update-pane">
      <button className="evidence-object" onClick={open} aria-label={target}>
        {task&&!source?<DeskDate date={task.due}/>:<svg viewBox="1 -1 162 131" fill="none" aria-hidden="true">
          <Material id={id}/>
          <ellipse cx="84" cy="108" rx="72" ry="18" opacity=".47" fill={url(id+'shade')}/>
          {tape?<Cassette id={id} playhead={progress}/>:<JournalBook id={id} chapter={{value:mmdd(entry.at)}}/>}
        </svg>}
      </button>
      <div className="update-what">
        <div className="update-at"><span>{mmdd(entry.at)} {time(entry.at)}</span>{current===0?<b>最近一次</b>:<button onClick={()=>switchTo(0)}>回到最近</button>}</div>
        <h3><Type>{detail.title}</Type></h3>
        <p><Type>{detail.description}</Type></p>
      </div>
      <ArrowRight className="update-arrow" size={20}/>
      <div className="update-follow">
        <div><Badge tone={detail.badge==='建议调整'?'gold':''}>{detail.badge}</Badge></div>
        <b><Type>{detail.why}</Type></b>
        <div className="update-links">
          {source&&tape&&<FactReplay f={source} onFrame={set} onRelease={()=>set(0)}/>}
          {task&&<button onClick={()=>show({type:'task',id:task.id})}>看行动</button>}
          <button onClick={()=>list(!sources)} aria-expanded={sources}><FileSearch2 size={14}/>{sources?'收起依据':'展开依据'}</button>
        </div>
      </div>
    </div>
    {sources&&<div className="update-detail">
      <div><b>触发记录</b><span>{entry.reason}</span></div>
      <div><b>当时的县域判断</b><span>{entry.type}　·　{entry.focus}</span></div>
      <Sources ids={detail.refs} max={4} caption="采用的依据"/>
    </div>}
  </section>
}
