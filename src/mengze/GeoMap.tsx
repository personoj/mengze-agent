import { useMemo,useState,useEffect } from 'react'
import { ArrowDownLeft, ArrowUpRight, ChevronRight, LocateFixed, Minus, Pause, Play, Plus, Search, X } from 'lucide-react'
import { allLocal,areaLabel,away,city,reading,routeLine,series,sideNotes,makeLink } from '../../shared/flows.ts'
import type { Link,Family,Direction,Area } from '../../shared/flows.ts'
import { FlowScene } from '../flow/FlowScene.tsx'
import type { Lens } from '../flow/FlowScene.tsx'
import { seriesFor,peerLocation } from './regions.ts'
import { MapCompare } from './MapCompare.tsx'
import { Type, Prose } from '../Type.tsx'
import { Readable } from './Readable.tsx'
import { useDesk } from './desk.ts'
import type { Props } from './Tools.tsx'
import '../flow/river-map.css'
import './flow.css'

export default function GeoMap({call,resource}:Props){
 const [desk,s]=useDesk()
 const b=s.boot.book,frame=call.frame,initial=frame.geo!
 const [scope,area]=useState<Area>(initial.scope)
 const [kind,family]=useState<Family>(initial.kind)
 const [dir,move]=useState<Direction>(initial.dir)
 const [focus,pick]=useState(initial.link)
 const [term,set]=useState('')
 const [halt,pause]=useState(false)
 const [aimAt,aim]=useState<Lens>()
 const [peek,highlight]=useState<string>()
 const [targets,pair]=useState(initial.targets)
 const [compareMode,compare]=useState(false)
 const [globalData,data]=useState<Link[]>([])
 const [failed,warn]=useState(false)
 const nation=scope==='network'
 useEffect(()=>{
   let live=true
   if(nation&&!globalData.length)void import('../../shared/od-network.ts').then(({network})=>{if(live){data(network.map(makeLink));warn(!network.length)}}).catch(()=>warn(true))
   return()=>{live=false}
 },[nation,globalData.length])
 const rows=useMemo(()=>scope==='network'?globalData.filter(r=>r.kind===kind).sort((a,b)=>a.rank-b.rank):seriesFor({scope,kind,dir,targets:[]}),[scope,kind,dir,globalData])
 const selected=rows.find(l=>l.id===focus)??(!nation&&targets.length?rows.find(l=>targets.includes(city(away(l)))):rows[0])
 const g={scope,kind,dir,targets}
 const peer=peerLocation(g,selected)
 const comparing=!nation&&targets.length>1
 useEffect(()=>{
    if(comparing&&selected&&peer)aim({type:'focus',link:selected})
 },[scope,kind,dir,targets])
 const view=useMemo(()=>({scope,kind,dir,pick:selected,rows}),[scope,kind,dir,selected,rows])
 const visible=rows.filter(r=>!term||routeLine(r).includes(term.trim()))
 const sectorMatch=!frame.countywide&&b.sectors.some(sector=>[sector.name,...sector.aliases].some(k=>frame.query.includes(k)))
 const notes=selected&&sectorMatch?sideNotes(b,frame.sid,selected):undefined
 function choose(row:Link,zoom:boolean){
   if(compareMode&&selected&&!nation){
      const next=[city(away(selected)),city(away(row))]
      if(next[0]===next[1]){desk.toast('请选择另一座城市');return}
      pair(next);compare(false);set('');return
   }
   if(!nation&&row.dir!==dir)move(row.dir)
   if(!nation&&targets.length&&!targets.includes(city(away(row))))pair([])
   pick(row.id)
   if(zoom)aim({type:'focus',link:row})
 }
 function reset(){set('');pick('');aim({type:'reset'})}
 
 const changed=scope!==initial.scope||kind!==initial.kind||dir!==initial.dir||targets.join('/')!==initial.targets.join('/')||focus!==initial.link
 function restore(){
    area(initial.scope);family(initial.kind);move(initial.dir);pick(initial.link);pair(initial.targets)
    compare(false);set('');highlight(undefined);aim({type:'reset'})
 }
 const compareCities=comparing?targets:[]
 const bring=(follow?:Family)=>{
    const rel=compareCities.length?compareCities.join('与'):selected?city(away(selected)):''
    const lane=scope==='xiaogan'?'孝感市':scope==='yunmeng'?'云梦县':''
    const aim=follow??kind
    const phrase=(lane&&rel?(dir==='in'?rel+'到'+lane:lane+'到'+rel):rel)
    const text=(!lane?'请核对城际样本中':follow?'再查':'请结合')+phrase+'的'+series[aim].title+'，'+(follow?'比较同口径记录。':'先去哪里找合作伙伴？')
    desk.bring(text,frame.sid)
 }
 const help=kind==='people'?'可据此选择劳动力和人才走访方向。':kind==='capital'?'可核对投资主体、行业及项目当前状态。':'可从联合专利申请人入手，核对所属行业和合作意愿。'
 if(!allLocal.length&&!nation)return <div className="mz-no">尚未导入流空间数据。请通过 tools/corridors.ts 导入本地资料。</div>
 return <div className={'mz-geoview '+kind+(resource||s.wide?' full':'')}>
  <div className="mz-geo-head"><div className="mz-tabs">{(['people','capital','tech'] as Family[]).map(k=><button key={k} className={kind===k?'picked':''} onClick={()=>{family(k);if(k==='people'&&scope==='yunmeng')area('xiaogan');reset()}}>{series[k].title}</button>)}</div>
    <select aria-label="地理口径" value={scope} onChange={e=>{area(e.target.value as Area);reset()}}>
      <option value="yunmeng" disabled={kind==='people'}>云梦县级</option><option value="xiaogan">孝感市级参照</option><option value="network">城际联系样本</option>
    </select>
    {!nation&&<div className="mz-tabs">{(['in','out'] as Direction[]).map(d=><button key={d} onClick={()=>{move(d);reset()}} className={dir===d?'picked':''}>{d==='in'?'流入':'流出'}</button>)}</div>}
  </div>
  <div className="mz-map-glass">
    <FlowScene aim={view} comparePoint={peer} renderKey={peer?kind+'-'+dir+'-'+peer.name:undefined} aimAt={aimAt} expanded={!!resource} county={()=>aim({type:'reset'})} choose={choose} peek={peek} halt={halt}/>
    {!resource&&changed&&<button className="mk-reset-geo" onClick={restore} data-avoid>恢复原查询</button>}
    <div className="mz-map-basis" data-avoid><b>{areaLabel[scope]} · {rows.length} 条联系</b><small>{series[kind].period} · {series[kind].basis}</small></div>
    <div className="mz-orbit-tools" data-avoid>
      <button aria-label="放大地图" onClick={()=>aim({type:'zoom',factor:.67})}><Plus size={17}/></button>
      <button aria-label="缩小地图" onClick={()=>aim({type:'zoom',factor:1.5})}><Minus size={17}/></button>
      <button aria-label="地图复位" onClick={()=>aim({type:'reset'})}><LocateFixed size={17}/></button>
      <button aria-label={halt?'继续流动':'暂停流动'} onClick={()=>pause(!halt)}>{halt?<Play size={16}/>:<Pause size={16}/>}</button>
    </div>
  </div>
  <section className="mz-geo-info">
    {comparing&&<MapCompare g={g} close={()=>{pair([]);aim({type:'reset'})}} select={r=>choose(r,true)}/>}
    {comparing&&<div className="mk-flow-actions">
      <button className="mz-secondary" onClick={()=>bring()}>带入会商</button>
      {(['people','capital','tech'] as Family[]).filter(k=>k!==kind).map(k=><button key={k} className="mz-link" onClick={()=>bring(k)}>追问{series[k].title}</button>)}
    </div>}
    {!comparing&&(selected?<div className="mz-block mz-map-selected">
      <h3><Prose>{routeLine(selected)}</Prose><strong><Prose>{reading(selected)}</Prose></strong></h3>
      {selected.note&&<p>{selected.note}</p>}
      <Readable className="mz-map-note">{notes?.next??help}</Readable>
      <button className="mz-link" onClick={()=>bring()}>带入会商</button>
      {!nation&&!comparing&&<button className="mz-link mz-start-compare" onClick={()=>{compare(v=>!v);set('')}}>{compareMode?'取消选择':'城市对照'}</button>}
    </div>:<div className="mz-block">{failed?'未能载入城际数据':nation?'正在载入城际联系…':'所选城市在这一口径缺记录，不能视为零。'}</div>)}
    <div className="mz-block mz-place-list">
      {compareMode&&selected&&<p>对照{city(away(selected))} · 请选择另一座城市</p>}
      <div className="mz-filter"><Search size={16}/><input aria-label="搜索城市" placeholder="搜索城市或地区" value={term} onChange={e=>set(e.target.value)}/>{term&&<button onClick={()=>set('')}><X size={15}/></button>}</div>
      <div className="mz-places">{visible.slice(0,nation?120:600).map(r=><button key={r.id} className={r.id===selected?.id?'picked':''} onMouseEnter={()=>highlight(r.id)} onMouseLeave={()=>highlight(undefined)} onClick={()=>choose(r,true)}>
        <small>{r.rank}</small><b>{nation?city(r.from)+' → '+city(r.to):away(r)}</b><span>{reading(r)}</span>
      </button>)}{!visible.length&&<p>选定范围没有这座城市的记录。</p>}</div>
    </div>
  </section>
  <details className="mz-credit mk-map-source"><summary>资料口径与底图</summary><p>{series[kind].intro}</p>团队提供的联系样本，连线仅表示关系。<a target="_blank" href="/flow/地理资料.txt" rel="noreferrer">底图来源</a></details>
 </div>
}
