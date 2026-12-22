import {flushSync} from 'react-dom'
let landed=Promise.resolve()
export function afterCarry(){return landed}
/** Keep the actual task title or map surface in place across the handoff. */
export function carry(name:'assign'|'location'|'priority',next:()=>void){
 const root=document.documentElement
 if(!document.startViewTransition||matchMedia('(prefers-reduced-motion: reduce)').matches||root.dataset.carry){
    next();return
 }
 root.dataset.carry=name
 try{
   const t=document.startViewTransition(()=>flushSync(next))
   landed=t.finished.then(()=>{},()=>{}).finally(()=>{delete root.dataset.carry})
 }catch{
   delete root.dataset.carry
   next()
 }
}
