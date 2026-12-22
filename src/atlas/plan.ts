import type { Assessment } from '../../shared/analysis.ts'
import type { Organization } from '../../shared/types.ts'
import { stockShape } from '../model/Stock.tsx'

export type Plant='works'|'mill'|'local'|'provider'|'park'|'proposal'
export type Point2=[number,number]
export type Site={x:number,z:number,yaw:number,w:number,d:number,h:number,kind:Plant}
export type Parcel=Site&{org?:Organization,id:string}
export type Theme='film'|'freight'|'metal'
export type Table={lots:Parcel[],theme:Theme,sid:string,seed:number,active:boolean,returned:boolean}
// Positions describe relationships on a miniature, never actual coordinates.
// Each bank has its own survey baseline. Plots, service gates, lane markings
// and freight movement share these two axes. Z increases towards the viewer.
export type Bank=-1|1
export const checkSide=(x:number):Bank=>x<0?-1:1
export const slope=(k:Bank)=>k===-1?.151:-.182
export const gridZ=(k:Bank,x:number,station:number)=>station+slope(k)*(x-k*35)
export const street=(k:Bank,z:number)=>k*(k===1?61.4:61.8)-slope(k)*z
export const blockStreet=(l:Site)=>l.kind==='mill'||l.kind==='park'?-15.65:l.kind==='works'||l.kind==='provider'?17.2:46.85
function site(kind:Plant,x:number,station:number,w:number,d:number,h:number):Site{
  const k=checkSide(x)
  return {x,z:gridZ(k,x,station),yaw:-Math.atan(slope(k)),w,d,h,kind}
}
export const places:Site[]=[
 site('works',-39,.5,25,18,8),
 site('mill',-36.6,-30.6,28,18,11),
 site('local',-30.8,32.5,26,17,7),
 site('provider',36.9,.45,32,24,11),
 site('park',29.8,-32.8,21,14,9),
 site('proposal',40,32.4,24,18,7.4),
]
export const span=124
export const aspect=1.62
export const river=(z:number)=>-1.41+Math.sin((z+16)*.045)*3.33+Math.sin(z*.093-.3)*.61
export const breadth=(z:number)=>6.07+.41*Math.cos(z*.129)+.8*Math.cos(z*.058-.35)
export const bridgeZ=2.15
export const pass=(z:number)=>river(z)-11.83
export const loop=(z:number)=>river(z)+11.78
export const riverside=(k:Bank,z:number)=>k===-1?pass(z):loop(z)
export const streetJunction=(k:Bank,station:number,outer=false):Point2=>{
  let x=k*(outer?61:12)
  for(let j=0;j<6;j++)x=(outer?street:riverside)(k,gridZ(k,x,station))
  return [x,gridZ(k,x,station)]
}
export const gateX=(lot:Site)=>lot.kind==='provider'?-3.35:lot.kind==='park'?-1.75:lot.kind==='mill'?1.35:-1
export const place=(lot:Site,x:number,z:number):Point2=>[lot.x+Math.cos(lot.yaw)*x+Math.sin(lot.yaw)*z,lot.z+Math.cos(lot.yaw)*z-Math.sin(lot.yaw)*x]
export const hashName=(text:string)=>[...text].reduce((s,v)=>(Math.imul(s,37)^v.charCodeAt(0))>>>0,229)
export function localFirms(a:Assessment){
  const rows=a.rows.map(r=>r.org)
  const possible=a.local.filter(o=>a.provider?.id!==o.id&&!rows.some(x=>x.id===o.id))
  return [...rows,...possible]
}
export function diagram(a:Assessment,idx=0):Table{
  const firms=localFirms(a)
  const local=firms.slice(idx*3,idx*3+3)
  const lots=places.map((site,i)=>{
    const org=i<3?local[i]:i===3?a.provider:i===4?a.park:a.lead
    return {...site,org,id:org?.id??'vacant'+i}
  })
  return {lots,theme:stockShape(a.s),sid:a.s.id,seed:hashName(a.s.name+(a.park?.name??'')),active:!!a.pilot||!!a.result,returned:!!(a.purchase?.orders?.sum??a.purchase?.n)}
}
export const plantTint:Record<Theme,[string,string,string]>={film:['#20786a','#3d9a84','#174f49'],metal:['#426985','#82a1ac','#1a4358'],freight:['#387e94','#74b8c0','#215763']}
export function offsetAvoidingLot(lot:Site,x:number,z:number,pad=0){
  const xx=x-lot.x,zz=z-lot.z
  return Math.abs(xx*Math.cos(lot.yaw)-zz*Math.sin(lot.yaw))<lot.w/2+pad&&Math.abs(xx*Math.sin(lot.yaw)+zz*Math.cos(lot.yaw))<lot.d/2+pad
}
