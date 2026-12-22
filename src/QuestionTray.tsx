import { useLayoutEffect, useRef } from 'react'
import {Factory,PencilLine,Layers,UsersRound,FolderSearch,UtilityPole,ChartSpline} from 'lucide-react'
import {county as countyStudy} from '../shared/study.ts'
import {GitBranch} from 'lucide-react'
import {starters,countyQuestion} from '../shared/questions.ts'
import {useDesk} from './store.tsx'
import {Type,Vignette} from './Type.tsx'
import './questions.css'

export function QuestionTray({id,sid,start,edit}:{id:string,sid?:string,start:(q:string,s?:string)=>void,edit:(q:string)=>void}){
  const {b}=useDesk()
  const cards=starters(b,sid)
  const ref=useRef<HTMLDivElement>(null)
  const county=!sid&&b.sectors.length>1
  const kind=countyStudy(b).kind
  const study=!sid&&kind!=='待定'
  const studyText=b.area+'为什么初判为'+kind+'？企业反馈会改变这个分型吗？'
  useLayoutEffect(()=>{
    const area=ref.current
    if(!area)return
    const fit=()=>{
      if(!area.isConnected||!area.contains(document.activeElement)&&!area.parentElement?.contains(document.activeElement))return
      const {bottom,top}=area.getBoundingClientRect()
      const v=window.visualViewport
      const margin=innerWidth<=760&&(!v||innerHeight-v.height<100)?71:14
      const base=top-(area.parentElement?.getBoundingClientRect().height||60)-14
      const over=bottom-(v?v.offsetTop+v.height:innerHeight)+margin
      if(over>4&&base>2)window.scrollBy({top:Math.min(base,over),behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
    }
    const t=window.requestAnimationFrame(fit)
    const mobile=()=>{if(window.visualViewport&&window.visualViewport.height<innerHeight*.8)fit()}
    window.visualViewport?.addEventListener('resize',mobile)
    return ()=>{cancelAnimationFrame(t);window.visualViewport?.removeEventListener('resize',mobile)}
  },[])
  if(!cards.length)return null
  return <div role="group" ref={ref} className="starter-tray" id={id} aria-label="从档案里接着问">
    <div className="starter-head">
      <span><Type>{sid?cards[0].s.name+' · 可以这样问':'从档案里接着问'}</Type></span>
      {county&&<button type="button" className="ask-county" onClick={()=>start(countyQuestion)}><Layers size={15}/><Type>全县先办哪件事？</Type></button>}
      {study&&<button type="button" className="ask-study" aria-label={studyText} onClick={()=>start(studyText)}><GitBranch size={15}/><Type>为何是{kind}？</Type></button>}
    </div>
    <div className="starter-line">
      {cards.map((item,i)=>{
        const {s,label,question,intent}=item
        const Icon=intent==='target'?UsersRound:intent==='host'?UtilityPole:intent==='verify'?FolderSearch:intent==='path'?ChartSpline:Factory
        return <div className="starter-card" key={question} style={{'--delay':i*28+'ms'} as React.CSSProperties}>
          <button type="button" aria-label={question} className="starter-send" onClick={()=>start(question,s.id)}>
            {s&&!sid?<Vignette s={s}/>:<div className="starter-no-art"><Icon size={23} strokeWidth={1.55}/></div>}
            <div>
              <div className="starter-intent"><Type>{sid?label:s.name+' · '+label}</Type></div>
              <b><Type>{question}</Type></b>
            </div>
          </button>
          <button type="button" className="starter-edit" title="改写问题" aria-label={'改写问题，'+question} onClick={()=>edit(question)}><PencilLine size={15}/></button>
        </div>
      })}
    </div>
  </div>
}
