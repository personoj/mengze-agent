import {useEffect,useMemo,useRef,useState} from 'react'
import type {CSSProperties} from 'react'
import {BookOpen,Check,ChevronDown,Crosshair,Expand,Focus,Minimize2,Minus,Pause,Play,Plus,Search,SquareSplitHorizontal,UnfoldVertical,X} from 'lucide-react'
import {directionSheet} from '../../shared/mandate.ts'
import {carry} from '../work/carry.ts'
import {series,findOrg,aligned,allLocal,areaLabel,availableArea,city,away,routeLine,pointName,reading,observation,makeLink,sideNotes,onFile,associatedInquiry,type Area,type Link,type Direction,type Family} from '../../shared/flows.ts'
import {assess,priority} from '../../shared/analysis.ts'
import {num} from '../../shared/format.ts'
import {useDesk} from '../store.tsx'
import {Type} from '../Type.tsx'
import {materialSound} from '../sounds.tsx'
import {palette} from './brush.ts'
import {FlowScene,type Lens} from './FlowScene.tsx'
import {Compass,Spool} from './Instrument.tsx'
import './river-map.css'

const families=Object.keys(series) as Family[]
const kinds=['xiaogan','yunmeng','network'] as Area[]
const views:Record<Area,string>={xiaogan:'孝感市',yunmeng:'云梦县',network:'城际联系'}
const labelOf=(x:Link)=>x.scope==='network'?city(x.from)+' 至 '+city(x.to):x.scope==='xiaogan'?city(away(x)):pointName(away(x))
function twin(r:Link,rows:Link[]){
 return rows.find(q=>q.from===r.to&&q.to===r.from&&q.scope===r.scope&&q.kind===r.kind)
}
function Passage({r,details}:{r:Link,details?:boolean}){
 const origin=r.scope==='network'?city(r.from):pointName(r.from)
 const dest=r.scope==='network'?city(r.to):pointName(r.to)
 return <div className={'od-leg '+(details?'details ':'')+((origin.length+dest.length)>12?'long':'')} aria-label={routeLine(r)}>
   <b><Type>{origin}</Type></b>
   <span><i/><i/><i/><span><Type>{r.kind==='tech'?'联申':r.kind==='capital'?'投资':'迁往'}</Type></span></span>
   <b><Type>{dest}</Type></b>
 </div>
}

export default function RiverMap(){
 const {b,route,go,show,save,busy,panel,toast}=useDesk()
 const board=useRef<HTMLDivElement>(null)
 const target=b.inquiries.find(q=>q.id===route.part)
 const primary=useMemo(()=>[...b.sectors].sort((x,y)=>priority(assess(b,y.id)).score-priority(assess(b,x.id)).score)[0],[b])
 const sector=b.sectors.find(s=>s.id===(target?.sid??route.id))??primary
 const sid=sector.id
 const q=target??associatedInquiry(b,sid)
 const filed=onFile(b,sid,q)
 const mission=q&&directionSheet(b,q)
 const topic=mission&&!mission.outdated&&!mission.evolved?(mission.last.questionFromUser??mission.last.title):q?.question??sector.line
 const initial=allLocal.find(r=>r.id===route.focus)??filed?.link
 const studyArea:Area=availableArea(b,'xiaogan')?'xiaogan':'network'
 const [kind,family]=useState<Family>(initial?.kind??(route.focus==='tech'?'tech':route.focus==='capital'?'capital':'people'))
 const [scope,region]=useState<Area>(initial?.scope??studyArea)
 const [dir,direction]=useState<Direction>(initial?.dir??'in')
 const [selected,select]=useState(initial?.id??'')
 const [network,collect]=useState<Link[]>()
 const [failed,failure]=useState(false)
 const [retry,tryAgain]=useState(0)
 const [peek,highlight]=useState<string>()
 const [stop,hold]=useState(false),[open,widen]=useState(false)
 const [lens,look]=useState<Lens>()
 const [mode,modeTo]=useState<'normal'|'find'|'compare'>('normal')
 const [search,filter]=useState(''),[peer,pair]=useState('')
 const [switching,setSwitching]=useState(false)
 const [windowTop,scroll]=useState(0)
 const [height,resize]=useState(innerHeight)
 useEffect(()=>{
   const measure=()=>resize(innerHeight)
   window.addEventListener('resize',measure)
   return()=>window.removeEventListener('resize',measure)
 },[])
 const lineHeight=Math.max(40,Math.min(64,Math.round(height*.052)))
 const offset=Math.max(0,Math.floor(windowTop/lineHeight)-4)
 const [note,notice]=useState('')
 const list=useRef<HTMLDivElement>(null)
 useEffect(()=>{
  if(scope!=='network'||network)return
  failure(false)
  void import('../../shared/od-network.ts').then(x=>collect(x.network.map(makeLink))).catch(()=>failure(true))
 },[scope,retry,network])
 useEffect(()=>{
   const esc=(e:KeyboardEvent)=>{
     if(e.key!=='Escape'||panel)return
     if(switching)setSwitching(false)
     else if(open)widen(false)
     else modeTo('normal')
   }
   window.addEventListener('keydown',esc)
   return()=>window.removeEventListener('keydown',esc)
 },[switching,open,panel])
 useEffect(()=>{if(!note)return;const t=setTimeout(()=>notice(''),3700);return()=>clearTimeout(t)},[note])
 const base=scope==='network'?network??[]:allLocal
 const rows=useMemo(()=>base.filter(s=>s.kind===kind&&s.scope===scope&&(scope==='network'||s.dir===dir)).sort((x,y)=>x.rank-y.rank),[base,scope,dir,kind])
 const pick=rows.find(t=>t.id===selected)??rows[0]
 const aim=useMemo(()=>({scope,dir,kind,rows,pick}),[dir,kind,scope,rows,pick])
 const inks=palette[kind]
 const metric=series[kind]
 const prospect=useMemo(()=>scope==='xiaogan'?rows.find(t=>t.id!==pick?.id&&findOrg(b,sid,t).length>0):undefined,[scope,rows,pick?.id,sid,b])
 const other=rows.find(t=>t.id===peer&&t.id!==pick?.id)??prospect??rows.find(t=>t.id!==pick?.id)
 const opposite=pick?twin(pick,base):undefined
 const side=pick?sideNotes(b,sid,pick):undefined
 const port=areaLabel[scope]
 const isCity=scope==='xiaogan',isNational=scope==='network'
 const focusCity=pick&&city(away(pick))
 const twinRows=other?[pick,other]:[]
 const across=twinRows.map(t=>aligned(t,base))
 const compare=[{name:'本方向',rows:twinRows},{name:'反方向',rows:twinRows.map(t=>twin(t,base))}]
 const pool=useMemo(()=>{
  const needle=search.trim().toLowerCase()
  if(!needle)return rows
  return rows.filter(t=>(labelOf(t)+t.from+t.to+t.note).toLowerCase().includes(needle))
 },[rows,search])
 const sPhone=pick?.kind==='tech'?'记录方向':pick?.kind==='capital'?'投资方向':'迁徙方向'
 const readout=pick&&reading(pick)
 const actionTitle=pick&&filed?.link.id===pick.id?'回到本次研判':!q?'带着线索提问':scope==='network'?'带回城际参照':'带回'+focusCity+'线索'
 const reset=()=>{filter('');highlight(undefined);setSwitching(false);modeTo('normal');pair('')}
 function jump(r:Link,zoom=true){
   if(!r)return
   if(mode==='compare'&&pick&&r.id!==pick.id){pair(r.id);look({type:'reset'});highlight(undefined);return}
   select(r.id)
   if(zoom)look({type:'focus',link:r})
   if(mode==='find')modeTo('normal')
   setSwitching(false)
   highlight(undefined)
   materialSound.cue('choose')
 }
 function changeLayer(next:Family,local=scope,d=dir){
   const use=next==='people'&&local==='yunmeng'?'xiaogan':local
   if(local!==use)notice('云梦未单列人口流，改看孝感市迁徙指数。')
   else notice('')
   const set=use==='network'?(network??[]):allLocal
   const here=set.filter(t=>t.kind===next&&t.scope===use&&(use==='network'||t.dir===d))
   const swap=next===kind&&scope===use&&dir!==d&&pick?here.find(r=>r.from===pick.to&&r.to===pick.from):undefined
   const best=swap??(scope===use&&next!==kind&&pick&&use==='xiaogan'&&mode==='compare'?here.find(r=>city(away(r))===focusCity):undefined)??here[0]
   family(next);region(use);direction(d);select(best?.id??'')
   if(scope===use&&next===kind)look({type:'reset'})
   reset()
   materialSound.cue('sheet',families.indexOf(next))
   list.current?.scrollTo(0,0)
 }
 async function take(){
   if(!pick||!pick.value||busy)return
   if(!q){show({type:'ask',sid,initial:'考虑'+routeLine(pick)+'的'+series[kind].basis+'，从哪里查找'+sector.name+'联系人？'});return}
   if(filed?.link.id!==pick.id){
     const ok=await save({type:'direction',sid,inquiry:q.id,link:pick.id})
     if(!ok)return
     materialSound.cue('stamp')
   }
   carry('location',()=>go('cases',q.id,'base','direction'))
 }
 function showGroup(to:'compare'|'find'|'normal'){
    if(mode===to)to='normal'
    modeTo(to);filter('');highlight(undefined)
    if(to==='compare')pair('')
    if(list.current)list.current.scrollTop=0
 }
 const rail=mode==='find'?pool:mode==='compare'?rows.filter(t=>t.id!==pick?.id):rows
 const first=Math.min(offset,Math.max(0,rail.length-1))
 const last=Math.min(rail.length,first+23)
 useEffect(()=>{scroll(0);if(list.current)list.current.scrollTop=0},[kind,scope,dir,mode,search])
 const newScope=(s:Area)=>{
    if(s==='yunmeng'&&kind==='people'){changeLayer('capital',s);notice('云梦县有资本和技术联系。人口迁徙请看孝感市。')}
    else changeLayer(kind,s)
 }
 return <div ref={board} className={'river-map '+kind+(open?' wide':'')+(stop?' paused':'')} style={{'--flow':inks.rim,'--light':inks.pale,'--beam':inks.glow} as CSSProperties}>
   <div className="od-envelope">
     <FlowScene aim={aim} choose={jump} county={()=>newScope('yunmeng')} halt={stop||!!panel} peek={mode==='compare'?other?.id:peek} paired={mode==='compare'?other:undefined} aimAt={lens} expanded={open}/>
     <div className="od-front" data-avoid>
       <div className="od-project"><button onClick={()=>q?go('cases',q.id,'base',filed?'direction':'assignment'):go('insight',sid)}><Type>{sector.name}</Type></button>
         <i/><button className="od-task-switch" onClick={()=>setSwitching(!switching)}><Type>{topic}</Type><ChevronDown size={16}/></button>
         {switching&&<div className="od-switchbox">{b.sectors.map(s=>{
           const target=associatedInquiry(b,s.id)
           return <button key={s.id} onClick={()=>{go('flow',s.id,target?.id);setSwitching(false)}}><Type>{target?.question??s.name}</Type>{s.id===sid&&<Check size={17}/>}</button>
         })}</div>}
       </div>
       <h1><Type>流空间分析</Type></h1>
       <div className="od-tabs">{families.map(h=><button key={h} aria-pressed={kind===h} onClick={()=>changeLayer(h)}>
         <Spool k={h}/><Type>{series[h].title}</Type>
       </button>)}</div>
     </div>
     <div className="od-territory" data-avoid>
       {kinds.filter(key=>availableArea(b,key)).map(k=><button key={k} aria-pressed={k===scope} onClick={()=>newScope(k)}><Type>{views[k]}</Type></button>)}
     </div>
     {note&&<div className="od-message" role="status"><Type>{note}</Type></div>}
     {open&&pick&&<div className="od-live" data-avoid><Passage r={pick}/><strong><Type>{readout}</Type></strong><button onClick={take}><Type>{actionTitle}</Type></button></div>}
     <div className="od-rose-wrap" data-avoid><button aria-label="回到初始视角" onClick={()=>look({type:'reset'})}><Compass/></button></div>
     <div className="od-foot" data-avoid>
       <button className="od-legend" onClick={()=>show({type:'flowInfo'})}>
         <span className="od-swatches"><i/><i/><i/></span>
         <span><Type>{metric.measure}由弱到强</Type></span>
       </button>
       <button className="od-attrib" onClick={()=>show({type:'flowInfo'})}><BookOpen size={16}/><Type>资料与地图来源</Type></button>
     </div>
     <div className="od-tools" data-avoid>
       <button title={stop?'继续流动':'暂停流动'} aria-label={stop?'继续流动':'暂停流动'} onClick={()=>hold(!stop)}>{stop?<Play/>:<Pause/>}</button>
       <i/>
       <button title="放大" aria-label="放大" onClick={()=>look({type:'zoom',factor:.68})}><Plus/></button>
       <button title="缩小" aria-label="缩小" onClick={()=>look({type:'zoom',factor:1.47})}><Minus/></button>
       <button title="聚焦选中联系" aria-label="聚焦选中联系" onClick={()=>look({type:'focus',link:pick})}><Focus/></button>
       <button title="复位" aria-label="复位" onClick={()=>look({type:'reset'})}><Crosshair/></button>
       <i/><button title={open?'还原分析栏':'展开地图'} aria-label={open?'还原分析栏':'展开地图'} onClick={()=>widen(!open)}>{open?<Minimize2/>:<Expand/>}</button>
     </div>
   </div>
   <aside className="od-side" aria-label="方向与城市比较">
     <div className="od-side-head">
        <span><Type>{metric.period}</Type></span><button onClick={()=>show({type:'flowInfo',link:pick})}><Type>{isCity?'孝感市级参照':scope==='network'?'全国选取':'云梦县级记录'}</Type></button>
     </div>
     {pick?<div className={'od-body mode-'+mode}>
       <div className="od-title">
         <h2><Type>{mode==='compare'?'城市对照':mode==='find'?'全部联系':isNational?metric.basis:(kind==='tech'?city(port)+'联合专利':dir==='in'?'流入'+port:port+'流出')}</Type></h2>
         {mode!=='normal'?<button className="od-icon" aria-label="收起" onClick={()=>showGroup('normal')}><X size={17}/></button>:
         !isNational&&<div className="od-dir" role="group" aria-label={sPhone}>
             {(['in','out'] as const).map(d=><button key={d} aria-pressed={d===dir} onClick={()=>changeLayer(kind,scope,d)}><Type>{kind==='tech'?(d==='in'?'作终点':'作起点'):d==='in'?'流入':'流出'}</Type></button>)}
         </div>}
       </div>
       {mode==='normal'?<>
         <div className="od-key" key={pick.id}>
           <button className="od-pair" aria-label={routeLine(pick)+'，聚焦'} onClick={()=>look({type:'focus',link:pick})}><Passage r={pick}/><Focus size={18}/></button>
           <button className="od-value" onClick={()=>show({type:'flowInfo',link:pick})}><strong><Type>{observation(pick)}</Type></strong><span><Type>{metric.unit}</Type></span></button>
           <p><Type>{pick.note?pick.note.replace(' → ',' 投资于 '):opposite?'反向 '+reading(opposite):isNational?'全国选取的城市联系':kind==='tech'?'联合申请资料中的联系强度':kind==='capital'?'上市公司对外投资记录':'市级迁徙联系'}</Type></p>
         </div>
       </>:mode==='find'?<label className="od-search"><Search size={20}/><input placeholder="输入城市或企业名称" value={search} onChange={e=>filter(e.target.value)} autoFocus/></label>:
       isCity&&other?<div className="od-pivot">
         <div className="pivot-grid">
           <div className="pivot-top">
             <Type>{dir==='in'?'终点':'起点'} · {port}</Type>
             {twinRows.map(t=><button key={t.id} onClick={()=>{modeTo('normal');select(t.id);look({type:'focus',link:t})}}><Type>{labelOf(t)}</Type></button>)}
           </div>
           {families.map((family,j)=>{
             const pair=across.map(p=>p[j].record)
             const max=Math.max(.001,...pair.map(t=>t?.value??0))
             return <div key={family} className={'pivot-line '+(family===kind?'active':'')} style={{'--series':palette[family].rim} as CSSProperties}>
               <span><b><Type>{series[family].title}</Type></b><Type>{series[family].unit}</Type></span>
               {pair.map((t,i)=>t?<button key={t.id} onClick={()=>show({type:'flowInfo',link:t})}><b><Type>{observation(t)}</Type></b><em><i style={{width:t.value/max*100+'%'}}/></em></button>:<small key={i}><Type>未收录</Type></small>)}
             </div>
           })}
         </div>
         <p><Type>{side?.comparison||'按同一方向分别对照三类联系。'}{twinRows.map(r=>findOrg(b,sid,r)[0]).filter(Boolean).length===2?'两地分别有'+twinRows.map(r=>findOrg(b,sid,r)[0].name).join('、')+'的线索。':''}</Type></p>
       </div>:
       <div className="od-twins"><h3><Type>{metric.measure}{kind==='capital'?' · 万元':''}</Type></h3>
          <div className="od-comparison">{twinRows.map((t,i)=><button key={t.id} onClick={()=>{modeTo('normal');select(t.id);look({type:'focus',link:t})}}>
            <span><Type>{labelOf(t)}</Type></span>
            <strong><Type>{observation(t)}</Type></strong>
            <em><i style={{width:100*t.value/Math.max(1,...twinRows.map(x=>x.value))+'%'}}/></em>
            <small><Type>{'反向　'+(compare[1].rows[i]?observation(compare[1].rows[i]!):'未收录')}</Type></small>
          </button>)}</div>
          <p><Type>{kind==='tech'?'按资料中的记录方向对照。仅反映联合专利联系。':isNational?'仅比较同一指标，反向量以选取记录为限。':(dir==='in'?'流入':'流出')+port+' · 同一指标下比较。'}</Type></p>
       </div>}
       <div className="od-table-top">
         <button onClick={()=>showGroup('find')}><Type>{mode==='find'?pool.length+' 条结果':mode==='compare'?'更换对照城市':(isNational?'城际联系':dir==='in'?'来源地':'目的地')+'　'+num(rows.length)}</Type>{mode==='normal'&&<Search size={16}/>}</button>
         {mode==='normal'&&rows.length>1?<button onClick={()=>showGroup('compare')}><SquareSplitHorizontal size={16}/><Type>城市对照</Type></button>:<span><Type>{metric.unit}</Type></span>}
       </div>
       <div className="od-rank" ref={list} data-total={rail.length} onScroll={e=>{const top=e.currentTarget.scrollTop;if(Math.abs(top-windowTop)>lineHeight)scroll(top)}}>
         {first>0&&<div style={{height:first*lineHeight}}/>}
         {rail.slice(first,last).map((t,i)=>{
           const lit=mode==='compare'?other===t:pick===t
           const p=labelOf(t)
           return <button key={t.id} data-rank={t.rank} style={{height:lineHeight}} title={routeLine(t)+' · '+reading(t)} className={'od-rank-item'+(p.length>7?' long':'')} aria-pressed={lit} onClick={()=>jump(t)}
             onMouseEnter={()=>highlight(t.id)} onMouseLeave={()=>highlight(undefined)}>
               <span className="od-num"><Type>{String(t.rank).padStart(2,'0')}</Type></span>
               <span className="od-name"><Type>{p}</Type></span>
               <span className="od-meter"><i style={{width:100*t.value/Math.max(.0001,rows[0].value)+'%',opacity:t.value?1:0}}/></span><b><Type>{observation(t)}</Type></b>
           </button>
         })}
         {last<rail.length&&<div style={{height:(rail.length-last)*lineHeight}}/>}
         {!rail.length&&<p className="od-blank"><Type>没有匹配的联系</Type></p>}
       </div>
       {mode==='normal'&&<section className="od-use" key={sid+pick.id}>
          <div className="od-why"><button className="od-fact" onClick={()=>show({type:'flowInfo',link:pick})}><Type>{side?.items[0]?sector.name+' · '+side.items[0].name:kind==='tech'?'查找联合研发伙伴':kind==='capital'?'核对投资行业':'查找协作企业'}</Type></button>
            <p><Type>{side?.comparison}{side?.next}</Type></p>
          </div>
          <button className="od-bring" onClick={take} disabled={busy||!pick.value}><Type>{actionTitle}</Type></button>
       </section>}
       {mode==='compare'&&<div className="od-pick-pair">{twinRows.map(r=><button className="od-bring" key={r.id} onClick={()=>{showGroup('normal');select(r.id);look({type:'focus',link:r})}}><Type>选{labelOf(r)}</Type></button>)}</div>}
     </div>:<div className="od-blank"><Type>{failed?'无法读取城际资料':'正在铺开地图'}</Type>{failed&&<button onClick={()=>tryAgain(retry+1)}>重试</button>}</div>}
   </aside>
 </div>
}
