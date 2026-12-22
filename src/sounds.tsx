import { Volume1, VolumeX } from 'lucide-react'
import { useSyncExternalStore } from 'react'
import type { Cue } from '../shared/foley.ts'
import { rate, synth } from '../shared/foley.ts'

const subscribers=new Set<()=>void>()
const setting='mz-material-sound'
let enabled=localStorage.getItem(setting)!=='off'
let session:AudioContext|undefined
const buffers=new Map<string,AudioBuffer>()
const playing=new Set<AudioBufferSourceNode>()
let feeding:AudioBufferSourceNode|undefined

export const materialSound={
  allowed:()=>enabled,
  set(value:boolean,remember=true){
    enabled=value
    if(remember)localStorage.setItem(setting,value?'on':'off')
    if(!value){
      for(const source of playing)try{source.stop()}catch{}
      playing.clear()
    }
    for(const fn of subscribers)fn()
  },
  ready(){
    if(!enabled||typeof AudioContext==='undefined')return
    try{
      if(session?.state==='closed'||!session)session=new AudioContext({latencyHint:'interactive'})
      if(session.state==='suspended')void session.resume().catch(()=>{})
    }catch{}
  },
  stopPress(){
    try{feeding?.stop()}catch{}
    feeding=undefined
  },
  cue(name:Cue,k=0){
    if(!enabled||document.visibilityState==='hidden')return
    this.ready()
    const c=session
    if(!c||c.state==='closed')return
    if(c.state==='suspended'&&!navigator.userActivation?.hasBeenActive)return
    try{
      const id=name+k
      let buffer=buffers.get(id)
      if(!buffer){
        const pcm=synth(name,k)
        buffer=c.createBuffer(1,pcm.length,rate)
        buffer.getChannelData(0).set(pcm);buffers.set(id,buffer)
      }
      const source=c.createBufferSource()
      source.buffer=buffer
      source.connect(c.destination)
      source.onended=()=>{source.disconnect();playing.delete(source);if(feeding===source)feeding=undefined}
      if(name==='feed'){this.stopPress();feeding=source}
      playing.add(source);source.start()
    }catch{}
  }
}
export function SoundButton(){
  const sound=useSyncExternalStore(fn=>{subscribers.add(fn);return ()=>{subscribers.delete(fn)}},materialSound.allowed)
  const label=sound?'关闭操作音效':'打开操作音效'
  const Icon=sound?Volume1:VolumeX
  return <button className="sound-hint" title={label} aria-label={label} aria-pressed={sound} onClick={()=>{
    materialSound.set(!sound)
    if(!sound)materialSound.cue('choose')
  }}><Icon size={18}/></button>
}
