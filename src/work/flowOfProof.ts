import {useLayoutEffect,useRef} from 'react'
import {num} from '../../shared/format.ts'
import type {Hearing} from '../../shared/hearing.ts'
import {smallMotion} from '../model/Stock.tsx'
import {afterCarry} from './carry.ts'

const shown=new Set<string>()
type Point={x:number,y:number}
function midpoint(el:Element,f=.5,y=.5):Point{
 const r=el.getBoundingClientRect()
 return {x:r.x+f*r.width,y:r.y+y*r.height}
}
/** Carry a number from its source to the object it actually changed. Motion
 * is attached to facts and version IDs. All controls work during the flight. */
export function useProof(h:Hearing,active:boolean){
 const board=useRef<HTMLDivElement>(null)
 const version=useRef(h.latest.id)
 const fact=h.receipt??h.gate
 const tag=h.receipt?.id??h.task?.last.id??h.gate.id
 const {p}=h
 useLayoutEffect(()=>{
   const changed=version.current!==h.latest.id
   version.current=h.latest.id
   const node=board.current
   if(!node||!active||shown.has(tag)||smallMotion()||document.hidden||(!changed&&h.receipt))return
   let closed=false
   const work:Animation[]=[],chips:HTMLElement[]=[]
   function move(el:Element,frames:Keyframe[],duration:number,delay=0){
     const effect=el.animate(frames,{duration,delay,easing:'cubic-bezier(.28,.64,.23,1)',fill:'none'})
     work.push(effect)
     return effect.finished.then(()=>true,()=>false)
   }
   function flare(el:Element){
     return move(el,[{filter:'brightness(1)'},{filter:'brightness(1.08) drop-shadow(0 3px 6px #d8954744)',offset:.45},{filter:'brightness(1)'}],470)
   }
   async function convey(from:Element,to:Point,label:string,tone:'amber'|'ink',duration:number){
     const start=midpoint(from)
     const dx=to.x-start.x,dy=to.y-start.y
     const limit=Math.min(56,Math.abs(dx)*.085)
     const el=document.createElement('div')
     el.setAttribute('aria-hidden','true')
     el.textContent=label
     el.className='proof-quantity '+tone
     el.style.left=start.x+'px';el.style.top=start.y+'px'
     chips.push(el);document.body.appendChild(el)
     const at=(x:number,y:number,scale:number,rot:number)=>'translate(-50%,-50%) translate3d('+x+'px,'+y+'px,0) scale('+scale+') rotate('+rot+'deg)'
     await move(el,[
      {opacity:0,transform:at(0,0,.78,0)},
      {opacity:1,transform:at(dx*.06,dy*.055-12,1.02,Math.sign(dx)*1.8),offset:.121},
      {opacity:1,transform:at(dx*.47,dy*.38-limit,1.13,Math.sign(dx)*-2.7),offset:.48},
      {opacity:.96,transform:at(dx*.96,dy*.91-7,.95,1.6),offset:.87},
      {opacity:0,transform:at(dx,dy,.72,0)}
     ],duration)
     el.remove()
   }
   async function connect(){
     await Promise.all([afterCarry(),document.fonts.ready])
     if(closed||!active||document.hidden)return
     const source=node!.querySelector('.archive-author button'),dest=node!.querySelector('.stock-art')
     if(!source||!dest)return
     if(shown.size>360)shown.clear()
     shown.add(tag)
     const segment=Math.min(1,(p.base+p.row.amount*.5)/p.cap)
     const items=node!.querySelectorAll<SVGGElement>('.stock-item')
     const sample=p.cap/(items.length||20)
     if(!changed){
       const key=node!.querySelector('.archive-body mark')
       if(key)await move(key,[{backgroundSize:'0% 100%'},{backgroundSize:'100% 100%'}],410)
       else await flare(source)
       if(closed)return
     }
     await convey(source,midpoint(dest,segment,.57),(changed?'可转 ':'外协 ')+num(changed?p.row.amount:p.gross,3)+' '+p.unit,changed?'ink':'amber',changed?684:764)
     if(closed)return
     let n=0
     const jobs:Promise<boolean>[]=[]
     for(let i=0;i<items.length;i++){
       if(i*sample<p.base-.0001||i*sample>=p.base+p.row.amount)continue
       jobs.push(move(items[i],[{translate:'0 0'},{translate:'0 -6px',filter:'brightness(1.18)',offset:.34},{translate:'0 0'}],448,n++*32))
     }
     await Promise.all(jobs)
     if(closed||changed||!p.decisive)return
     const ask=node!.querySelector('.gate-answer b'),take=node!.querySelector('.request-call .agent-who small')
     if(!ask||!take)return
     await convey(ask,midpoint(take),'至少 '+num(p.required,3)+' '+p.unit,'ink',787)
     if(closed)return
     void flare(take)
     const card=node!.querySelector('.request-call')
     if(card)void move(card,[{boxShadow:'0 0 0 1px #31735558'},{boxShadow:'0 0 0 7px #37846b25',offset:.34},{boxShadow:'0 0 0 12px #37846b00'}],747)
   }
   const stop=()=>{
     closed=true
     for(const a of work)a.cancel()
     for(const chip of chips)chip.remove()
   }
   void connect().catch(stop)
   window.addEventListener('pointerdown',stop,{once:true})
   window.addEventListener('keydown',stop,{once:true})
   window.addEventListener('wheel',stop,{once:true})
   return()=>{
     stop();window.removeEventListener('pointerdown',stop);window.removeEventListener('keydown',stop);window.removeEventListener('wheel',stop)
   }
 },[tag,h.latest.id,active])
 return board
}
