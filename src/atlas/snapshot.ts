import type { Anchor } from './engine.ts'
import type { Table } from './plan.ts'
import { diagram } from './plan.ts'
import type { Assessment } from '../../shared/analysis.ts'

// Only the land and buildings are cached. The visible routes, evidence,
// sequence of arrival, targets and selection always come from the active book.
type Proof={image:HTMLCanvasElement,points:Anchor[]}
const results=new Map<string,Promise<Proof>>()
function layout(){
  return window.innerWidth<620?{width:522,height:341}:
    window.innerWidth<1110?{width:686,height:300}:
    window.innerHeight<=810?{width:812,height:298}:{width:812,height:334}
}
export function snapshot(t:Table,viewport?:{width:number,height:number}){
  const size=viewport??layout()
  const id=JSON.stringify([size.width,size.height,t.seed,t.active,t.theme,t.lots.map(l=>[l.org?.id,l.org?.name])])
  const from=results.get(id)
  if(from)return from
  const job=paint(t,size)
  results.set(id,job)
  while(results.size>3)results.delete(results.keys().next().value!)
  return job
}
async function paint(t:Table,size:{width:number,height:number}){
  const mod=await import('./engine.ts')
  await document.fonts.ready
  const canvas=document.createElement('canvas')
  let projected:Anchor[]=[]
  const v=mod.buildTable(canvas,t,points=>projected=points,()=>{},size)
  try{
    const image=document.createElement('canvas')
    image.width=canvas.width;image.height=canvas.height
    const c=image.getContext('2d')!
    c.drawImage(canvas,0,0)
    return {image,points:projected}
  }finally{v.dispose()}
}
export function prepareLinks(a:Assessment){
  if(!a.provider||a.rows.length<2||a.rows.length>3)return
  const t=diagram(a)
  void snapshot(t).catch(()=>{})
}
