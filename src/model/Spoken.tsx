import {Fragment, memo, useMemo, useState} from 'react'
import { Quote } from 'lucide-react'
import { anchors } from '../../shared/anchors.ts'
import { takeNotes, type Snippet } from '../../shared/extract.ts'
import { timingFor } from '../../shared/phrases.ts'
import { label } from '../../shared/format.ts'
import type { Dialogue,Industry,Metric } from '../../shared/types.ts'
import { clipSource, Replay } from '../Replay.tsx'
import { Type, Prose } from '../Type.tsx'
import { useDesk } from '../store.tsx'
import { Trace, useWaveform } from './QuoteMark.tsx'
import './spoken.css'

function findWords(text:string,notes:Snippet[],s:Industry){
  return anchors(text,notes.filter(n=>typeof n.value==='number'),s)
}

export const Emphasis=memo(function Emphasis({line,s,question}:{line:Dialogue,s:Industry,question?:string}){
  if(line.speaker!=='company'||line.cut)return <Type>{line.text||'…'}</Type>
  const text=line.text||'…'
  const items=takeNotes(text,s,question)
  const points=findWords(text,items,s)
  return points.length?<Prose>{points.map(({idx,start,end},j)=><Fragment key={start}>
    {text.slice(points[j-1]?.end||0,start)}<mark data-word={items[idx].metric}>{text.slice(start,end)}</mark>
  </Fragment>)}{text.slice(points.at(-1)!.end)}</Prose>:<Type>{text}</Type>
})

type Part={index:number,n:Snippet,selected:boolean}
export function AnswerPhrase({text,line,s,parts,active,focus,select}:{text:string,line?:Dialogue,s:Industry,parts:Part[],active?:Metric,focus:(m?:Metric)=>void,select:(i:number)=>void}){
  const {b}=useDesk()
  const timing=useWaveform(clipSource(b.id,line?.clip),line?.text||text)
  const [p,frame]=useState(0)
  const numbers=useMemo(()=>parts.filter(x=>typeof x.n.value==='number'),[parts])
  const words=useMemo(()=>{
    const phrase=line?.text||text
    const offset=Math.max(0,phrase.indexOf(text))
    return findWords(text,numbers.map(x=>x.n),s).map(a=>({...a,...timingFor(phrase,{start:a.start+offset,end:a.end+offset},timing?.speech)}))
  },[text,line,numbers,s,timing])
  return <div className="answer-quote">
    <Quote className="quote-sign" size={18}/>
    <p><Prose>
      {words.map(({idx,start,end,from,to},j)=>{
        const {n,index,selected}=numbers[idx],m=n.metric
        const lit=active===m||p>0&&p>=from-.03&&p<=to+.04
        const tag=label(m,s)
        return <Fragment key={start}>{text.slice(words[j-1]?.end||0,start)}<button className={'heard-word'+(lit?' lit':'')+(!selected?' off':'')} type="button" data-word={m} aria-label={'对照'+tag+'，原话'+text.slice(start,end)} title={'核对'+tag}
          onMouseEnter={()=>focus(m)} onMouseLeave={()=>focus()} onClick={()=>select(index)}>{text.slice(start,end)}</button></Fragment>
      })}
      {text.slice(words.at(-1)?.end||0)}
    </Prose></p>
    <Replay line={line} onFrame={frame} onRelease={()=>frame(0)} accessory={timing?<Trace timing={timing} p={p}/>:undefined}/>
  </div>
}

export function TapeSplit({open,bound}:{open:number,bound:number}){
  const split=Math.max(0,Math.min(1,open/(open+bound)))
  return <div className="tape-split" role="img" aria-label={'可转比例 '+(100*split).toFixed(1)+'%'} style={{'--share':(100*split)+'%'} as React.CSSProperties}>
    <div className="tape-film"><span/></div>
    <div className="tape-ruler"/>
    <i className="split-index" hidden={split===0||split===1}/>
    <i className="split-sprocket"/>
    <i className="split-sprocket end"/>
  </div>
}
