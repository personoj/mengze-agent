import type {Page} from 'playwright'
import {writeFileSync} from 'node:fs'

// Instrument just the rendered audio paths of the isolated rehearsal browser.
// No other process or OS device is captured. Do not use on a microphone run.
declare global {
 interface Window {
   mzTestAudio:{time:number,rate:number,data:Float32Array}[]
   mzTx:number
 }
}
export async function monitorAudio(page:Page){
  await page.addInitScript(()=>{
    window.mzTestAudio=[];window.mzTx=performance.now()
    const recorders=new WeakMap<AudioContext,ScriptProcessorNode>()
    const connect=AudioNode.prototype.connect
    const tap=(node:AudioNode,context:AudioContext)=>{
      let recorder=recorders.get(context)
      if(!recorder){
        recorder=context.createScriptProcessor(4096,1,1)
        const rate=context.sampleRate
        let last=-1
        recorder.onaudioprocess=e=>{
          const pcm=e.inputBuffer.getChannelData(0)
          const clock=performance.now()-context.currentTime*1000
          const expected=clock+1000*(e.playbackTime-2*pcm.length/rate)
          const time=last>=0&&Math.abs(expected-last)<80?last:expected
          last=time+pcm.length/rate*1000
          if(pcm.some(s=>Math.abs(s)>.00001))window.mzTestAudio.push({time,rate,data:new Float32Array(pcm)})
        }
        Reflect.apply(connect,recorder,[context.destination])
        recorders.set(context,recorder)
      }
      Reflect.apply(connect,node,[recorder])
    }
    AudioNode.prototype.connect=function(this:AudioNode,...args:unknown[]){
      if(args[0] instanceof AudioDestinationNode&&this.context instanceof AudioContext)tap(this,this.context)
      return Reflect.apply(connect,this,args)
    } as typeof AudioNode.prototype.connect
    const original=HTMLMediaElement.prototype.play
    const wired=new WeakSet<HTMLAudioElement>()
    let bus:AudioContext|undefined
    HTMLMediaElement.prototype.play=function(){
      if(this instanceof HTMLAudioElement&&!wired.has(this)&&new URL(this.src).origin===location.origin){
        wired.add(this)
        bus??=new AudioContext()
        bus.createMediaElementSource(this).connect(bus.destination)
        void bus.resume()
      }
      return original.call(this)
    }
  })
}
export async function startCapture(page:Page){
  return page.evaluate(()=>window.mzTx=performance.now())
}
export async function getSamples(page:Page,path:string,rate=24000){
  const length=await page.evaluate(()=>Math.ceil(performance.now()-window.mzTx))
  const data:Buffer[]=[]
  for(let offset=0;offset<length;offset+=5000){
    const duration=Math.min(5000,length-offset)
    const res=await page.evaluate(({duration,offset,rate})=>{
      const lane=new Float32Array(Math.round(duration/1000*rate))
      for(const row of window.mzTestAudio){
        const start=Math.round((row.time-window.mzTx-offset)/1000*rate)
        const factor=row.rate/rate,n=Math.round(row.data.length/factor)
        if(start>=lane.length||start+n<=0)continue
        for(let i=Math.max(0,-start);i<n&&start+i<lane.length;i++){
          const j=i*factor,ix=Math.floor(j)
          lane[i+start]+=row.data[ix]+((row.data[ix+1]??row.data[ix])-row.data[ix])*(j-ix)
        }
      }
      const pcm=Int16Array.from(lane,v=>Math.max(-32767,Math.min(32767,Math.round(v*32767))))
      const buf=new Uint8Array(pcm.buffer)
      let str=''
      for(let j=0;j<buf.length;j+=8192)str+=String.fromCharCode(...buf.subarray(j,j+8192))
      return btoa(str)
    },{duration,offset,rate})
    data.push(Buffer.from(res,'base64'))
  }
  writeFileSync(path,Buffer.concat(data))
  return length
}
