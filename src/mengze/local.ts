import type { Boot,Library } from './types.ts'
import {inProgress} from './types.ts'

const profile=new URL(location.href).searchParams.get('profile')
export const reviewProfile=profile==='review'||profile==='showcase'
const dbName='mz.workbench.'+(reviewProfile?profile:'desk')
export const preference=(name:string)=>dbName+'.'+name

/** A separate IndexedDB record per file and browser origin. Streaming text is
 * checkpointed while the provider is connected and committed again on finish. */
export async function openLibrary(boot:Boot){
 const db=await new Promise<IDBDatabase>((ok,fail)=>{
   const req=indexedDB.open(dbName,1)
   req.onupgradeneeded=()=>{req.result.createObjectStore('ledger')}
   req.onerror=()=>fail(req.error)
   req.onsuccess=()=>ok(req.result)
 })
 const get=await new Promise<Library|undefined>((ok,fail)=>{
   const req=db.transaction('ledger').objectStore('ledger').get(boot.book.id)
   req.onsuccess=()=>ok(req.result)
   req.onerror=()=>fail(req.error)
 })
 const data=get??{threads:[],records:[],tasks:[]}
 for(const t of data.threads)for(const r of t.turns){
   if(inProgress(r))r.stage='interrupted'
 }
 function write(next:Library,onerror:()=>void){
   const tx=db.transaction('ledger','readwrite')
   tx.onabort=onerror
   tx.objectStore('ledger').put(next,boot.book.id)
 }
 return {data,write}
}

