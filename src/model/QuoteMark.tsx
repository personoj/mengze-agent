import { useEffect,useId,useMemo,useState,memo } from 'react'
import { AudioLines,Quote } from 'lucide-react'
import { timingFor,speechMap } from '../../shared/phrases.ts'
import { asNumber } from '../../shared/extract.ts'
import { num } from '../../shared/format.ts'
import { Prose } from '../Type.tsx'

const clamp=(x:number)=>Math.max(0,Math.min(x,1))
export type Timing={path:string,boundary:number,duration:number,speech:number[]}
const cache=new Map<string,Timing>()
// Use the actual PCM amplitude for the trace. Only the first phrase break
// guides the transition. The transcript itself is left verbatim.
export function waveform(buffer:ArrayBuffer,position=.32):Timing|undefined{
  const view=new DataView(buffer)
  if(view.byteLength<48||view.getUint32(0)!==0x52494646||view.getUint16(20,true)!==1||view.getUint16(34,true)!==16)return
  const rate=view.getUint32(24,true),channels=view.getUint16(22,true)
  if(!rate||!channels)return
  let off=12
  while(off+8<buffer.byteLength&&view.getUint32(off)!==0x64617461){
    const len=view.getUint32(off+4,true)
    off+=8+len+(len%2)
  }
  if(off+8>=buffer.byteLength)return
  const length=Math.min(view.getUint32(off+4,true),buffer.byteLength-off-8)
  const samples=new Int16Array(buffer,off+8,Math.floor(length/2)),duration=samples.length/channels/rate
  const bars=128
  const peaks=new Float32Array(bars)
  for(let i=0;i<samples.length;i+=2){
    const k=Math.floor(i/samples.length*bars)
    peaks[k]+=samples[i]*samples[i]
  }
  const high=Math.max(1,...peaks)
  const heights=Array.from(peaks,x=>Math.cbrt(x/high))
  const path=heights.map((v,k)=>'M'+(k*2+1)+' '+(22-v*20).toFixed(1)+'V'+(24+v*20).toFixed(1)).join('')
  let boundary=position,best=Infinity
  for(let i=Math.round(.18*bars);i<Math.round(.46*bars);i++){
    const score=heights[i]+(heights[i-1]+heights[i+1])*.44+Math.abs((i+.5)/bars-position)*4
    if(score<best){boundary=(i+.5)/bars;best=score}
  }
  return {path,boundary,duration,speech:speechMap(heights)}
}
export function useWaveform(url:string,quote:string){
  const [data,set]=useState<Timing|undefined>(()=>cache.get(url))
  useEffect(()=>{
    if(!url||cache.has(url)){set(cache.get(url));return}
    const abort=new AbortController()
    const stop=quote.search(/[，,。！；、]/)
    const position=stop<=0?.32:Math.min(.4,Math.max(.23,(stop+1)/quote.length))
    void fetch(url,{signal:abort.signal}).then(async res=>{
      if(!res.ok)return
      const data=waveform(await res.arrayBuffer(),position)
      if(!data||abort.signal.aborted)return
      if(cache.size>16)cache.delete(cache.keys().next().value!)
      cache.set(url,data);set(data)
    }).catch(()=>{})
    return()=>abort.abort()
  },[url,quote])
  return data
}
export function Trace({timing,p=0}:{timing:Timing,p?:number}){
  const uid=useId().replace(/[^a-z0-9]/gi,'')+'wave'
  return <svg className="quote-scale" width="195" height="42" viewBox="0 0 256 46" preserveAspectRatio="none" aria-hidden="true">
    <defs><path id={uid} d={timing.path} strokeWidth="1.46" strokeLinecap="round"/><clipPath id={uid+'clip'}><rect width={256*clamp(p)} height="46"/></clipPath></defs>
    <use href={'#'+uid} stroke="#bfd2c4"/>
    <use href={'#'+uid} stroke="#126554" clipPath={'url(#'+uid+'clip)'}/>
    {p>0&&p<1&&<path d={`M${256*p} 1V45`} stroke="#bd632d" strokeWidth="1.15"/>}
  </svg>
}
const Annotated=memo(function Annotated({quote,open,bound,unit,position,timing}:{quote:string,open:number,bound?:number,unit:string,position:number,timing?:Timing}){
  const parts=useMemo(()=>{
    const token=unit.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
    const pattern=new RegExp('([零〇一二两三四五六七八九十百千万亿点]+|[0-9]+(?:[,，][0-9]{3})*(?:\\.[0-9]+)?(?:\\s*[万千百亿])?)\\s*'+token,'g')
    return [...quote.matchAll(pattern)].map(m=>{
      const val=asNumber(m[1]),i=m.index!
      const locked=val===bound&&(bound!==open||/指定|客户|锁定/.test(quote.slice(Math.max(0,i-9),i+9)))
      const t=timingFor(quote,{start:i,end:i+m[0].length},timing?.speech)
      return {i,from:Math.max(0,t.from-.022),text:m[0],key:locked?'locked':val===open?'open':''}
    })
  },[quote,open,bound,timing,unit])
  const text:React.ReactNode[]=[]
  let last=0
  for(const {i,from,text:word,key} of parts){
    if(last<i)text.push(quote.slice(last,i))
    text.push(key?<mark key={i} className={key+(position>=from?' lit':'')}>{word}</mark>:word)
    last=i+word.length
  }
  if(last<quote.length)text.push(quote.slice(last))
  return <q><Prose>“{text}”</Prose></q>
})
export function QuoteMark({speaker,quote,unit,timing,position,open,bound,playing}:{speaker:string,quote:string,unit:string,timing?:Timing,position:number,open:number,bound?:number,playing:boolean}){
  const p=clamp(position)
  return <div className={'decision-quote'+(playing?' quote-focus':'')}>
    <div className="cue-copy">
      <div className="cue-caption">{playing?<AudioLines size={15}/>:<Quote size={14}/>} {speaker} <i/> {playing?'回放关键一句':'原始记录'}
       {playing&&timing&&<span>{(timing.duration*p).toFixed(1)} / {num(timing.duration)} 秒</span>}
      </div>
      <Annotated quote={quote} open={open} bound={bound} unit={unit} position={p} timing={timing}/>
    </div>
    {timing&&<Trace timing={timing} p={p}/>}
  </div>
}
