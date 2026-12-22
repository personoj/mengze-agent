import {raw} from './od-local.ts'
import {num} from './format.ts'
import type {Book,Organization,Inquiry} from './types.ts'

export type Family='people'|'capital'|'tech'
export type Area='xiaogan'|'yunmeng'|'network'
export type Direction='in'|'out'
export type XY=[number,number]
export type Entry=[Family,string,string,number,number,number,number,number,number,number,Area?,Direction?,string?]
export type Link={
  id:string,kind:Family,from:string,to:string,value:number,rank:number,weight:number,
  start:XY,end:XY,scope:Area,dir:Direction,note:string
}
export const series={
 people:{title:'人口流',short:'人口',unit:'迁徙指数',measure:'迁徙指数',period:'2025 年',basis:'地级市迁徙指数',intro:'人口迁徙只用孝感市级参照。指数反映迁徙联系，不能推算人数或云梦县净流量。'},
 capital:{title:'资本流',short:'资本',unit:'万元',measure:'投资额',period:'截至 2025 年底',basis:'上市公司对外投资',intro:'记录已披露的企业投资联系。历史金额无法代表后续投资意向，行业和项目要逐一核对。'},
 tech:{title:'技术流',short:'技术',unit:'联系强度',measure:'技术联系强度',period:'2025 年',basis:'联合专利联系',intro:'方向沿用联合申请资料的起终点，不代表技术转让。强度值和原注中的专利件数分别展示。'}
}
export const areaLabel={xiaogan:'孝感市',yunmeng:'云梦县',network:'城际样本'}
export function makeLink(t:Entry,i:number):Link{
 const [kind,from,to,value,rank,weight,x0,y0,x1,y1,scope='network',dir='in',note='']=t
 return {id:(scope==='network'?'n':'l')+i,kind,from,to,value,rank,weight,start:[x0,y0],end:[x1,y1],scope,dir,note}
}
export const allLocal=raw.map(makeLink)
export const home:Record<'xiaogan'|'yunmeng',XY>={xiaogan:[113.921,30.929],yunmeng:[113.745,31.024]}
export const observation=(r:Link)=>r.value===0?'0':num(r.value,2)
export const reading=(r:Link)=>r.kind==='capital'?observation(r)+' 万元':series[r.kind].unit+' '+observation(r)
export const routeLine=(r:Link)=>r.from+' 至 '+r.to
export const away=(r:Link)=>r.dir==='in'?r.from:r.to
export function city(name:string){
 if(/^孝感市?云梦/.test(name))return '云梦'
 if(/^孝感市?孝南/.test(name))return '孝南'
 if(/^孝感市?安陆/.test(name))return '安陆'
 for(const key of ['武汉','成都','北京','天津','上海','重庆','苏州','南京','天水','常州','盐城','西安','长沙','广州','深圳','东莞','襄阳','郑州','杭州','合肥','黄石','鄂州','孝感'])if(name.startsWith(key))return key
 return name.replace(/自治州$/,'州').replace(/市$/,'')
}
export function pointName(name:string){
 const concise=name.replace(/^孝感市?(?=(云梦|孝南|安陆))/,'')
 return /市.+市$/.test(concise)?concise:concise.replace(/市$/,'')
}
export function availableArea(b:Pick<Book,'area'>,scope:Area){
 if(scope==='network')return true
 const yunmeng=/云梦/.test(b.area)
 if(scope==='yunmeng')return yunmeng
 return yunmeng||/孝感/.test(b.area)
}
export function findOrg(b:Book,sid:string,r:Link){
 const other=city(away(r))
 const names=r.scope==='network'?[city(r.from),city(r.to)]:[other]
 return b.orgs.filter(o=>o.sid===sid&&(o.kind==='招商线索'||o.kind==='服务机构')&&names.some(s=>s.length>=2&&o.place.includes(s)))
}
export function associatedInquiry(b:Book,sid:string){
 return b.inquiries.find(i=>i.id===sid+'-case'&&i.sid===sid)??b.inquiries.find(i=>i.sid===sid&&!i.plan.compare&&i.plan.intent!=='study')
}
/** Return the same two endpoints in each series, without summing.
 * District-level records have nonuniform place names and are kept separate. */
export function aligned(r:Link,stream:Link[]=allLocal){
 return (['people','capital','tech'] as Family[]).map(k=>{
    const record=r.scope==='yunmeng'?r.kind===k?r:undefined:
      stream.find(t=>t.kind===k&&t.scope===r.scope&&t.from===r.from&&t.to===r.to&&t.value>=0)
    return {kind:k,record}
 })
}
export function directionEvidence(r:Link){
 if(r.scope!=='xiaogan')return ''
 const ranks=aligned(r).filter(x=>x.record?.rank===1)
 const name=city(away(r))
 const towards=r.dir==='in'?'以孝感为终点':'以孝感为起点'
 if(ranks.length===3)return towards+'的三组记录里，'+name+'都排第一。'
 if(ranks.length===2)return name+'在这个方向的'+ranks.map(x=>series[x.kind].title).join('和')+'均排第一。'
 return ''
}
export function sideNotes(b:Book,sid:string,r:Link){
 const items=findOrg(b,sid,r)
 const name=city(away(r)),s=b.sectors.find(el=>el.id===sid)
 let next='先从'+name+'查找'+(s?.name??'相关')+'企业和服务机构，核对产品、资质与合作意愿。'
 if(r.scope==='network')next='查访'+city(r.from)+'与'+city(r.to)+'两地的合作方式，再查与'+b.area+'的实际联系。'
 else if(items.length){
   const firm=items[0]
   next=firm.name+'在'+firm.place+'。'+(firm.kind==='招商线索'?'可向'+(firm.person.split(' · ')[0]||'项目方')+'核对订单条件和投产安排。':'可先核对服务能力与排期。')
 }else if(r.kind==='capital'&&r.note){
   next='先核对这笔投资与'+s?.name+'的关系。当地档案尚未匹配到同行线索。'
 }else if(r.kind==='tech')next='从'+name+'的联合专利申请人查起，核对有没有'+(s?.process||'相关工艺')+'与验证能力。'
 const other=r.scope==='network'?[]:allLocal.filter(x=>x.scope===r.scope&&x.kind===r.kind&&x.dir===r.dir&&x.id!==r.id)
 const known=other.find(x=>findOrg(b,sid,x).length>0)
 const back=allLocal.find(x=>x.scope===r.scope&&x.kind===r.kind&&x.dir!==r.dir&&x.from===r.to&&x.to===r.from)
 return {items,next,known,back,aligned:aligned(r),comparison:directionEvidence(r)}
}
export type DirectionMemo={id:string,sid:string,inquiry:string,at:string,actor:string,link:Link,match?:string,reason:string,task?:string}
export function onFile(b:Book,sid:string,q?:Pick<Inquiry,'id'>){
 return b.directions?.findLast(x=>x.sid===sid&&(!q||x.inquiry===q.id))
}
export function rationale(b:Book,sid:string,r:Link){
 const {items,next}=sideNotes(b,sid,r)
 const scope=r.scope==='network'?'全国选取联系':r.scope==='xiaogan'?'孝感市级参照':'云梦县级记录'
 const head=routeLine(r)+'，'+series[r.kind].period+' '+reading(r)+'（'+scope+'）。'
 return head+directionEvidence(r)+(r.kind==='tech'?'仅作联合研发线索。':r.kind==='capital'?'历史投资不代替意向。':'迁徙联系仅用来缩小搜索范围。')+next
}
export function goalRoute(b:Book,sid:string,kind:Family,scope:Area,dir:Direction){
 const options=allLocal.filter(r=>r.scope===scope&&r.dir===dir&&r.kind===kind&&r.value>0).sort((a,b)=>a.rank-b.rank)
 const hit=options.find(r=>findOrg(b,sid,r).length)
 return hit??options[0]
}
