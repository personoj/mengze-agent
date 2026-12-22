import { useEffect, useRef, useState } from 'react'
import { AudioLines, Pause, Play } from 'lucide-react'
import type { Book, Dialogue, Fact } from '../shared/types.ts'
import { useDesk } from './store.tsx'

let playing:HTMLAudioElement|undefined
export function recording(b:Book,f:Fact){
  return b.interviews.find(i=>i.id===f.interview)?.lines.find(l=>l.speaker==='company'&&!l.cut&&l.clip&&l.text.includes(f.quote))
}
export function clipSource(book:string,key?:string){
  return key?/^(ask|say)[0-5]$/.test(key)?'/audio/'+key+'.wav':'/api/clip?book='+encodeURIComponent(book)+'&clip='+encodeURIComponent(key):''
}
type Sync={accessory?:React.ReactNode,onListen?:(seconds:number)=>void,onRelease?:()=>void,onFrame?:(p:number)=>void,auto?:boolean}
export function Replay({line,compact=false,accessory,onListen,onFrame,onRelease,auto=false}:{line?:Dialogue,compact?:boolean}&Sync){
  const {b,toast}=useDesk()
  const [on,setOn]=useState(false)
  const audio=useRef<HTMLAudioElement|undefined>(undefined)
  const raf=useRef(0)
  const handlers=useRef({onListen,onRelease,onFrame})
  handlers.current={onListen,onRelease,onFrame}
  const started=useRef(false)
  const key=line&&!line.cut?line.clip:undefined
  const src=clipSource(b.id,key)
  useEffect(()=>{
    const initial=!started.current&&auto&&!!src
    const when=performance.now()
    const id=initial?window.setTimeout(()=>{
      if(!started.current&&document.visibilityState==='visible'&&performance.now()-when<970)void toggle(true)
    },245):0
    return()=>{
      clearTimeout(id)
      cancelAnimationFrame(raf.current)
      if(playing===audio.current)playing=undefined
      const p=audio.current
      if(p){
        p.onplaying=p.onended=p.onpause=null
        p.pause()
        audio.current=undefined
        setOn(false)
      }
    }
  },[])
  if(!src)return null
  async function toggle(automatic=false){
    started.current=true
    try{
      if(on&&audio.current){audio.current.pause();return}
      if(playing)playing.pause()
      const player=audio.current??new Audio(src)
      audio.current=player;playing=player
      const requested=performance.now()
      let announced=false
      const frame=()=>{
        if(player!==playing||player.paused||player.ended)return
        handlers.current.onFrame?.(Math.min(1,player.currentTime/(player.duration||5)))
        raf.current=requestAnimationFrame(frame)
      }
      player.onplaying=()=>{
        if(announced||player!==playing)return
        if(automatic&&performance.now()-requested>850){player.pause();return}
        announced=true
        setOn(true)
        handlers.current.onListen?.(Number.isFinite(player.duration)?player.duration:4.5)
        if(handlers.current.onFrame)frame()
      }
      const release=()=>{
        if(!announced)return
        announced=false
        cancelAnimationFrame(raf.current)
        if(playing===player)playing=undefined
        if(handlers.current.onFrame)player.currentTime=0
        handlers.current.onRelease?.()
        setOn(false)
      }
      player.onpause=player.onended=release
      await player.play()
    }catch{
      if(!automatic&&audio.current)toast('这段音频不可用，仍可查看原文',true)
      setOn(false)
    }
  }
  const stop=onFrame?'停止回放':'暂停回放'
  return <button className={'replay '+(on?'playing':'')} onClick={()=>void toggle()} title="仅回放演练合成音频" aria-label={on?stop:'重听这句'}>{on?<Pause size={13}/>:<Play size={13}/>}{accessory}{compact?null:on?stop:'重听这句'}</button>
}
export function FactReplay({f,...sync}:{f:Fact}&Sync){
  const {b}=useDesk()
  const line=recording(b,f)
  return <Replay line={line} {...sync}/>
}
