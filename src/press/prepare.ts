import type { Assessment } from '../../shared/analysis.ts'
import { actorIndex } from '../model/Confluence.tsx'
import { briefName } from './art.ts'
import type { WorkOrder } from './art.ts'
import { pouchCanvas } from './pouch.tsx'
import type { PressController } from './render.ts'

export function workFor(a:Assessment){
  return a.slow.map(w=>{
    const style=actorIndex(a,w.org.id)
    return {id:w.org.id,style,name:w.org.name,title:briefName(w.org.name,style),active:true}
  })
}
type Hardware={canvas:HTMLCanvasElement,view:PressController}
type Warm={key:string,stage:Promise<Hardware|null>,expiry:number}
let ready:Warm|undefined
const signature=(company:string,jobs:WorkOrder[],hours:number)=>JSON.stringify([company,hours,jobs.map(j=>[j.id,j.name,j.title,j.style])])

function expire(slot:Warm){
  if(slot!==ready)return
  clearTimeout(slot.expiry)
  ready=undefined
  void slot.stage.then(hw=>hw?.view.dispose())
}
async function fabricate(company:string,jobs:WorkOrder[],hours:number){
  try{
    const {mountPress}=await import('./render.ts')
    await document.fonts.ready
    const canvas=document.createElement('canvas')
    const gpu=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
    const backup=gpu?undefined:(await import('./cpu-press.ts')).cpuPress
    canvas.tabIndex=0
    canvas.setAttribute('aria-label','可拖动旋转的软包装打样机')
    const view=mountPress(canvas,company,jobs,()=>{},hours,backup)
    return {canvas,view}
  }catch{
    return null
  }
}
export async function receivePress(company:string,jobs:WorkOrder[],hours:number){
  const wanted=signature(company,jobs,hours)
  if(ready?.key===wanted){
    const slot=ready
    ready=undefined;clearTimeout(slot.expiry)
    return slot.stage
  }
  if(ready)expire(ready)
  return fabricate(company,jobs,hours)
}
export function preparePress(a:Assessment){
  if(!a.provider||a.s.name!=='食品包装'||!a.slow.length||a.slow.length>4||a.pilot||!a.batchHours.n||!a.slots.n||!a.maxBatches)return
  const company=a.provider.name,work=workFor(a),hours=work.length*a.batchHours.n
  const key=signature(company,work,hours)
  let retired=false,handle=0,j=0
  function prime(){
    if(retired||document.querySelector('.press-room')||document.hidden)return
    if(ready?.key===key)return
    if(j<work.length){
      try{pouchCanvas(work[j++])}catch{return}
      handle=window.setTimeout(prime,45)
      return
    }
    if(ready)expire(ready)
    const next:Warm={key,stage:fabricate(company,work,hours),expiry:0}
    next.expiry=window.setTimeout(()=>expire(next),1000*130)
    ready=next
  }
  handle=window.setTimeout(prime,1270)
  return()=>{retired=true;clearTimeout(handle)}
}
