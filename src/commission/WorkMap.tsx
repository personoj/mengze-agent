import {useMemo,useState}from'react'
import {BookOpen,Pause,Play}from'lucide-react'
import type {Hearing}from'../../shared/hearing.ts'
import {aligned,allLocal,city,away,observation,series,type Family,type Link}from'../../shared/flows.ts'
import {useDesk}from'../store.tsx'
import {Type}from'../Type.tsx'
import {FlowScene}from'../flow/FlowScene.tsx'
import {geography}from'./record.ts'
import '../flow/river-map.css'

export default function MapWork({h,id,family,renderKey,settled}:{h:Hearing,id?:string,family?:Family,renderKey:string,settled:(id:string)=>void}){
 const {b,show,panel}=useDesk()
 const selected=allLocal.find(r=>r.id===id)
 const g=geography(b,h,selected?city(away(selected)):'')
 const main=g?.main,peer=g?.peer
 const [manual,set]=useState<{family:Family,key:string}|undefined>()
 const key=id+'-'+family
 const kind=manual?.key===key?manual.family:family??selected?.kind??'people'
 const [stop,pause]=useState(false)
 const aim=useMemo(()=>{
  const rows=allLocal.filter(r=>r.kind===kind&&r.scope==='xiaogan'&&r.dir==='in')
  return {scope:'xiaogan' as const,dir:'in' as const,kind,rows,pick:rows.find(r=>main&&r.from===main.from)}
 },[kind,main])
 const pose=useMemo(()=>aim.pick?{type:'focus' as const,link:aim.pick}:undefined,[aim,renderKey])
 if(!main)return <div>本地没有匹配的城际参照。</div>
 const lines=aligned(main)
 const pair=peer&&aligned(peer)
 const other=pair?.find(r=>r.kind===kind)?.record
 const inspect=(r:Link)=>show({type:'flowInfo',link:r})
 return <div className="workspace-map river-map" data-stream={kind}>
   <div className="map-surface">
    <FlowScene aim={aim} comparePoint={peer?{name:city(away(peer)),xy:peer.start,id:other?.id??peer.id,known:!!other}:undefined} renderKey={renderKey} settled={settled} aimAt={pose} choose={inspect} halt={stop||!!panel} expanded paired={other} peek={other?.id} county={()=>inspect(main)}/>
    <button className="city-origin" onClick={()=>inspect(aim.pick??main)} data-avoid><BookOpen size={18}/><Type>流入孝感 · {series[kind].measure}</Type></button>
    <button className="flow-halt" aria-label={stop?'继续流动':'暂停流动'} onClick={()=>pause(!stop)}>{stop?<Play size={16}/>:<Pause size={16}/>}</button>
   </div>
   <div className="map-comparison" data-measure={kind}>
    <div className="geo-measure"><span>市级参照</span><b><Type>{g.from}</Type></b><span><Type>{peer?city(away(peer)):''}</Type></span></div>
    {lines.map((t,i)=>{
      const x=pair?.[i].record
      return <button key={t.kind} className="geo-measure" onClick={()=>set({key,family:t.kind})} aria-pressed={kind===t.kind}>
       <span><Type>{series[t.kind].title}　{series[t.kind].unit}</Type></span>
       <b><Type>{t.record?observation(t.record):'未收录'}</Type></b><span><Type>{x?observation(x):'未收录'}</Type></span>
      </button>
    })}
   </div>
 </div>
}
