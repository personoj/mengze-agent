import type { DatabaseSync } from 'node:sqlite'
import type { Interview } from '../shared/types.ts'
import { id } from '../shared/format.ts'
import { prompts, replies } from '../shared/story.ts'

// Audio from the simulation model only. Mic frames pass through without storage.
type Temp={org:string,book:string,data:Buffer,text:string,created:number}
export class Clips{
  cache=new Map<string,Temp>()
  cleanup:NodeJS.Timeout
  constructor(){
    this.cleanup=setInterval(()=>this.prune(),60000)
    this.cleanup.unref()
  }
  prune(){
    const cutoff=Date.now()-15*60*1000
    let total=0
    for(const [k,v] of [...this.cache.entries()].reverse()){
      if(v.created<cutoff||total+v.data.length>24*1024*1024)this.cache.delete(k)
      else total+=v.data.length
    }
  }
  offer(book:string,org:string,pcm:Buffer,text:string) {
    if(!pcm.length||pcm.length>3*1024*1024||!text.trim())return
    const key=id()
    this.cache.set(key,{org,book,data:pcm,text:text.trim(),created:Date.now()})
    this.prune()
    return key
  }
  commit(db:DatabaseSync,book:string,interview:Interview){
    const stored:string[]=[]
    for(const line of interview.lines){
      const key=line.clip
      if(!key)continue
      if(line.cut||line.kind==='mic'||line.kind==='typed'){delete line.clip;continue}
      if(line.kind==='recorded'){
        const known=/^(ask|say)[0-5]$/.test(key)&&(key.startsWith('ask')?prompts:replies)[Number(key.at(-1))]
        if(known!==line.text)delete line.clip
        continue
      }
      const hit=this.cache.get(key)
      if(!hit||hit.book!==book||hit.org!==interview.org||hit.text!==line.text.trim()||line.kind!=='live'){delete line.clip;continue}
      db.prepare('INSERT OR IGNORE INTO audio(id,book,interview,pcm) VALUES(?,?,?,?)').run(key,book,interview.id,hit.data)
      stored.push(key)
    }
    return stored
  }
  get(db:DatabaseSync,book:string,key:string){
    const hit=this.cache.get(key)
    if(hit?.book===book)return hit.data
    const row=db.prepare('SELECT pcm FROM audio WHERE book=? AND id=?').get(book,key)
    if(row?.pcm instanceof Uint8Array)return Buffer.from(row.pcm)
  }
  dispose(){clearInterval(this.cleanup);this.cache.clear()}
}
export function makeWave(pcm:Buffer){
  const h=Buffer.alloc(44)
  h.write('RIFF');h.writeUInt32LE(pcm.length+36,4);h.write('WAVEfmt ',8)
  h.writeUInt32LE(16,16);h.writeUInt16LE(1,20);h.writeUInt16LE(1,22);h.writeUInt32LE(24000,24)
  h.writeUInt32LE(48000,28);h.writeUInt16LE(2,32);h.writeUInt16LE(16,34)
  h.write('data',36);h.writeUInt32LE(pcm.length,40)
  return Buffer.concat([h,pcm])
}
