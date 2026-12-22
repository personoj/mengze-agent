import { allLocal,areaLabel,away,city,observation,reading,routeLine,series } from '../../shared/flows.ts'
import type { Area,Direction,Family,Link } from '../../shared/flows.ts'
import type { Geo } from './types.ts'

const reference=(r:Link)=>city(away(r))
const names=new Set(allLocal.map(reference).filter(name=>name.length>=2&&name!=='孝感'&&name!=='云梦'))
const families:Family[]=['tech','capital','people']
export function geoFor(q:string,prior?:Geo):Geo{
 const matched=families.filter(k=>k==='tech'?/专利|技术|研发|联申/.test(q):k==='capital'?/资本|资金|投资额|投资联系|看投资|查投资/.test(q):/人口|迁徙|人才流/.test(q))
 const kind=matched[0]??prior?.kind??'tech'
 const targets=[...names].filter(x=>q.includes(x)).sort((a,b)=>q.indexOf(a)-q.indexOf(b)).slice(0,4)
 const wanted=targets.length?targets:prior?.targets??[]
 const scope:Area=kind==='people'||/孝感|市级/.test(q)?'xiaogan':/只看云梦|只查县|县级|只看本县/.test(q)?'yunmeng':wanted.length?'xiaogan':prior?.scope??'yunmeng'
 // Keep the direction explicit. When the question has no direction, prefer a
 // slice where both cities have real observations in that same direction.
 const counts=(dir:Direction)=>wanted.filter(name=>allLocal.some(r=>r.scope===scope&&r.kind===kind&&r.dir===dir&&reference(r)===name)).length
 const dir=/流出|向外|对外|迁出|出发|投向|(?:云梦|孝感)[县市]?(?:至|到|与外地)/.test(q)?'out':
  /流入|迁入|入境|流向云梦|(?:至|到)(?:云梦|孝感)/.test(q)?'in':
  counts('out')>counts('in')?'out':counts('out')<counts('in')?'in':prior?.dir??'in'
 return {scope,kind,dir,targets:wanted}
}
export function seriesFor(g:Geo){
 return allLocal.filter(l=>l.kind===g.kind&&l.scope===g.scope&&l.dir===g.dir).sort((x,y)=>x.rank-y.rank)
}
export function related(g:Geo,name:string,dir:Direction=g.dir){
 return allLocal.filter(r=>r.kind===g.kind&&r.scope===g.scope&&r.dir===dir&&reference(r)===name)
}
export function cityEvidence(g:Geo){
 const rows=seriesFor(g),info=series[g.kind]
 const area=areaLabel[g.scope]
 const label=g.scope==='yunmeng'?'云梦县级记录':'孝感市级参照'
 const near=g.targets.map(name=>({name,records:related(g,name)}))
 const chosen=near.flatMap(m=>m.records)[0]??(!near.length?rows[0]:undefined)
 const titles=near.map(item=>item.name+(item.records.length===1?' '+observation(item.records[0]):item.records.length?' '+item.records.length+' 条':'未收录'))
 const comparable=near.length>1&&near.every(r=>r.records.length===1)
 const direction=(g.dir==='in'?'以'+area+'为终点':'以'+area+'为起点')
 const explain=near.length?near.map(row=>row.records.length?row.records.map(r=>routeLine(r)+'，'+reading(r)+(r.note?'，'+r.note:'')).join('。'):row.name+'在该方向缺记录').join('。'):rows.slice(0,3).map(r=>routeLine(r)+'，'+reading(r)).join('。')
 const reciprocal=near.map(row=>related(g,row.name,g.dir==='in'?'out':'in')).flat()
 const county=g.scope==='yunmeng'?[]:g.targets.flatMap(target=>allLocal.filter(r=>r.scope==='yunmeng'&&r.kind===g.kind&&reference(r)===target))
 const detail=label+'，'+info.period+'，'+info.basis+'。'+direction+'。'+(explain||'这一方向没有收录')+'。'+
   (reciprocal.length?'反向另有'+reciprocal.map(r=>routeLine(r)+' '+reading(r)).join('、')+'。':'')+
   (county.length?'另列县级记录，'+county.map(r=>routeLine(r)+(r.note?' '+r.note:reading(r))).join('、')+'。':'')+info.intro+' 两种地域口径不可合并，缺值不代表零。'
 let conclusion=''
 if(near.length>1){
   const items=near.map(m=>m.name).join('、')
   const where=g.scope==='xiaogan'?'孝感市级参照':'云梦县级记录'
   const context=info.period+'的'+where
   conclusion=comparable?'':'同一方向的记录不齐，暂不对'+items+'排序。'
   if(comparable){
     const best=[...near].sort((x,y)=>y.records[0].value-x.records[0].value)
     const pick=best[0].name
     const more=info.measure
     const equal=best.filter(r=>r.records[0].value===best[0].records[0].value)
     const route=g.dir==='in'?pick+'至'+area:area+'至'+pick
     conclusion=equal.length>1?'按'+context+'，'+equal.map(r=>r.name).join('、')+'的'+more+'并列。':
       '优先核查'+pick+'。按'+context+'，'+route+'的'+more+(near.length===2?'更高。':'最高。')
   }
 }
 return {rows,chosen,near,county,label,comparable,detail,conclusion,summary:near.length>1?titles.join(' · '):area+' · '+info.title+' '+rows.length+' 条'}
}
export function peerLocation(g:Geo,main?:Link){
 if(!main||g.scope==='network'||g.targets.length<2)return
 const name=g.targets.find(n=>n!==city(away(main)))
 if(!name)return
 const row=related(g,name)[0]
 const other=row??allLocal.find(r=>reference(r)===name)
 if(!other)return
 return {name,known:!!row,id:row?.id??'unreported',xy:other.dir==='in'?other.start:other.end}
}

