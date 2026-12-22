import type {Book,Observation} from './types.ts'
import {num,pct,unique} from './format.ts'

/** Explain an observation against its immediate predecessor. Do not recompute
 * an old delay from the current customer or from a later trial outcome. */
export function evolution(b:Book,entry:Observation,prev?:Observation){
  const sector=b.sectors.find(s=>s.id===entry.sid)
  const step=sector?.process??'交付'
  const company=(id:string)=>b.orgs.find(o=>o.id===id)?.name||'一位买方'
  const who=(ids:string[])=>ids.slice(0,2).map(company).join('、')+(ids.length>2?'等':'')
  const added=entry.firms.filter(key=>!prev?.firms.includes(key))
  const onTime=(entry.within??[]).filter(key=>!prev?.within?.includes(key))
  const missing=prev?.firms.filter(key=>!entry.firms.includes(key)&&!entry.within?.includes(key))||[]
  const addedRefs=entry.refs.filter(id=>!prev?.refs.includes(id))
  const newFacts=b.facts.filter(f=>addedRefs.includes(f.id))
  // A finished trial can cite an existing interview for the first time. Its
  // completion is the event to show, even if the interview has a recording.
  const source=newFacts.findLast(f=>f.metric==='lead'&&[...added,...onTime].includes(f.org))??
    newFacts.findLast(f=>f.metric==='landed')??
    (entry.action&&entry.wait===prev?.wait?undefined:newFacts.findLast(f=>['progress','lead','goal'].includes(f.metric))??newFacts.at(-1))
  const right=entry.firms.length
  const left=prev?.firms.length??0
  const scope=right+' 家'+step+'超过预期'
  const count=left!==right?'超期企业从 '+left+' 家变为 '+right+' 家':'仍有 '+scope
  const actual=entry.wait!=null?num(entry.wait)+' 天':'暂无超期样本'
  const paired=prev&&prev.wait!=null&&entry.wait!=null&&prev.wait!==entry.wait?'，平均用时从 '+num(prev.wait)+' 天变为 '+actual:''
  const named=onTime[0]||added[0]
  let title=entry.issue
  let description=entry.message
  let badge=!prev?'起点':entry.proposal===prev.proposal?'方向保留':'建议调整'
  if(prev){
    if(entry.type!==prev.type){
      title='县域初判从'+prev.type+'变为'+entry.type
      description='调查重点随之复核。'+entry.focus+'。'
    }else if(onTime.length){
      title=who(onTime)+'达到自己的交期目标'
      description='本次核对 '+(right+(entry.within?.length??0))+' 家，'+scope+'。逐家比较，按期企业不计入超期均值。'
    }else if(added.length){
      title=who(added)+(left?'也在等':'反馈')+step+(left?'':'慢')
      description=count+paired+'。'
    }else if(missing.length){
      title=who(missing)+'暂时缺少可比记录'
      description=count+'。暂时没有可用记录的企业仍需复核，不能据此认定交期已经改善。'
    }else if(entry.action&&entry.proposal!==prev.proposal){
      title=entry.proposal
      description=entry.message
    }else if(entry.wait!==prev.wait){
      title=step+'超期企业平均用时变为 '+actual
      description=scope+'。'+entry.message
    }else if(entry.share!==prev.share&&entry.share!=null&&prev.share!=null){
      title='本地配套率从 '+pct(prev.share)+' 变为 '+pct(entry.share)
    }else if(entry.operating!==prev.operating&&entry.operating!=null&&prev.operating!=null){
      title='到期项目投产率从 '+pct(prev.operating)+' 变为 '+pct(entry.operating)
    }else if(entry.proposal!==prev.proposal){
      title=entry.proposal
    }else if(addedRefs.length){
      title=entry.reason
      description=entry.message
    }
  }
  const before=prev?.proposal
  const why=title===entry.proposal&&before?'原安排 · '+before:entry.proposal
  const refs=unique([...addedRefs,...entry.refs])
  return {title,description,badge,why,refs,addedRefs,source,named}
}
