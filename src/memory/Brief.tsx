import {memo,useId} from 'react'
import type {Assessment} from '../../shared/analysis.ts'
import type {Fact,Organization} from '../../shared/types.ts'
import {displayValue,expired,label,mmdd,num,recordKind} from '../../shared/format.ts'
import {ChevronDown} from 'lucide-react'
import {Type} from '../Type.tsx'
import {JournalBook} from './Papers.tsx'
import {Material,url} from './materials.tsx'

export function priorNote(a:Assessment,org:Organization,topic?:string){
  const gaps=a.gaps.filter(g=>g.org.id===org.id)
  const g=gaps.find(g=>g.question===topic)??gaps[0]
  const local=a.facts.filter(f=>f.org===org.id)
  const row=a.rows.find(r=>r.org.id===org.id)
  const priority=g?.metric==='open'&&row?.estimated&&row.gross.fact
  const f=(priority||local.findLast(x=>g?.refs.includes(x.id)))??local.findLast(x=>typeof x.value==='number')??local.at(-1)
  if(!f)return
  const value=typeof f.value==='number'?num(f.value):f.date.slice(5).replace('-','.')
  const reason=g?.question===topic||!topic?g?.why:undefined
  return {f,value,title:typeof f.value==='number'?label(f.metric,a.s)+' '+displayValue(f,a.s):label(f.metric,a.s),reason}
}

export const Brief=memo(function Brief({f,value,title,reason}:{f:Fact,value:string,title:string,reason?:string}){
  const id=useId().replace(/[^a-z0-9]/gi,'')+'brief'
  return <details className="call-brief">
    <summary>
      <svg viewBox="23 3 125 116" fill="none" aria-hidden="true">
        <Material id={id}/>
        <ellipse cx="84" cy="104" rx="67" ry="13" fill={url(id+'shade')} opacity=".53"/>
        <JournalBook id={id} chapter={{value}}/>
      </svg>
      <div>
        <div className="brief-meta"><span><Type>{'上次'+(f.origin==='走访'?'走访':f.origin==='语音回访'?'回访':'记录')}</Type></span><time>{mmdd(f.date)}</time><i/>{expired(f)?'待更新':recordKind(f)}<ChevronDown size={14}/></div>
        <div className="brief-value"><Type>{title}</Type></div>
        <p><Type>{reason||f.quote}</Type></p>
      </div>
    </summary>
    <div className="brief-source">{reason&&<p>“{f.quote}”</p>}<span>{f.source}　·　{f.scope}</span></div>
  </details>
})
