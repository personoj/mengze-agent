import type { Dialogue } from '../shared/types.ts'
import { id } from '../shared/format.ts'
import { prompts,replies,topicIndex } from '../shared/story.ts'
import type { Followups } from '../shared/survey.ts'
import { QuestionVoice } from './question-voice.ts'

export type CallState={
  phase:'connecting'|'asking'|'waiting'|'speaking'|'idle'|'listening'
  mode:'live'|'offline'|'pending'
  lines:Dialogue[]
  muted:boolean
  mic:'on'|'off'|'request'
  active:string
  caption:string
  next?:string
  requestLead?:boolean
}
export const initial:CallState={phase:'connecting',mode:'pending',lines:[],muted:false,mic:'off',active:'',caption:''}

class Sound {
  ctx:AudioContext
  volume:GainNode
  analyser:AnalyserNode
  playing=new Set<AudioBufferSourceNode>()
  startAt=0
  constructor(){
    this.ctx=new AudioContext({latencyHint:'interactive'})
    this.volume=this.ctx.createGain()
    this.analyser=this.ctx.createAnalyser()
    this.analyser.fftSize=256
    this.volume.connect(this.analyser).connect(this.ctx.destination)
    void this.ctx.resume()
  }
  samples=new Float32Array(128)
  volumeOf(analyser=this.analyser){
    const samples=this.samples
    analyser.getFloatTimeDomainData(samples)
    return Math.sqrt(samples.reduce((a,v)=>a+v*v,0)/samples.length)
  }
  ring(){
    const t=this.ctx.currentTime
    for(const [k,hz] of [493.88,739.99].entries()){
      const source=this.ctx.createOscillator()
      const gain=this.ctx.createGain()
      source.frequency.value=hz
      const start=t+0.14*k
      gain.gain.setValueAtTime(.0001,start)
      gain.gain.exponentialRampToValueAtTime(.045,start+.035)
      gain.gain.exponentialRampToValueAtTime(.0001,start+.38)
      source.connect(gain).connect(this.volume)
      source.start(start);source.stop(start+.42)
    }
  }
  get remaining(){return this.ctx.state==='running'?Math.max(0,(this.startAt-this.ctx.currentTime)*1000):0}
  queue(buf:AudioBuffer){
    const source=this.ctx.createBufferSource()
    source.buffer=buf
    source.connect(this.volume)
    this.playing.add(source)
    source.onended=()=>{this.playing.delete(source);source.disconnect()}
    this.startAt=Math.max(this.ctx.currentTime+.018,this.startAt)
    const at=this.startAt
    source.start(at);this.startAt+=buf.duration
    return at
  }
  queuePCM(data:ArrayBuffer) {
    const samples=new Int16Array(data)
    if(samples.length===0)return
    const buffer=this.ctx.createBuffer(1,samples.length,24000)
    const target=buffer.getChannelData(0)
    for(let i=0;i<samples.length;i++)target[i]=samples[i]/32768
    return this.queue(buffer)
  }
  async fetchClip(file:string){
    return this.ctx.decodeAudioData(await (await fetch('/audio/'+file+'.wav')).arrayBuffer())
  }
  stop(){
    for(const source of this.playing)try{source.stop()}catch{}
    this.playing.clear();this.startAt=0
  }
  close(){
    this.stop()
    if(this.ctx.state!=='closed')void this.ctx.close()
  }
}
export class CallSession {
  data:CallState={...initial,lines:[]}
  sound:Sound
  ws?:WebSocket
  startTime=Date.now()
  stopped=false
  receiving=false
  skip=false
  companyId=''
  lastQuestion=''
  version=0
  guided=true
  managed=false
  private directive?:{text:string,idx:number}
  private acceptedLead=''
  first=false
  timers=new Set<number>()
  listenStream?:MediaStream
  worklet?:AudioWorkletNode
  micContext?:AudioContext
  micMeter?:AnalyserNode
  energy(){return this.sound.volumeOf(this.data.phase==='listening'?this.micMeter:undefined)}
  onState:(data:CallState)=>void
  story:boolean
  topic:string
  asCompany:boolean
  expects=false
  answeredByUser=false
  warning:(message:string)=>void
  follow:Followups
  guide?:QuestionVoice
  constructor(opts:{onState:(data:CallState)=>void,story:boolean,topic:string,follow:Followups,book:string,org:string,asCompany:boolean,cloud:boolean,warning:(msg:string)=>void}){
    this.onState=opts.onState;this.story=opts.story;this.topic=opts.topic;this.warning=opts.warning;this.asCompany=opts.asCompany
    this.follow=opts.follow
    this.sound=new Sound()
    this.sound.ring()
    if(opts.cloud){
      this.connect(opts.book,opts.org)
      if(!this.asCompany)this.guide=new QuestionVoice(opts.book,opts.org)
    }
    else this.patch({mode:'offline'})
    this.later(()=>{
      if(this.version!==0||this.managed)return
      if(this.asCompany){this.patch({phase:'waiting'});this.deliver('电话接通，请直接开口询问。')}
      else void this.ask(this.topic,prompts.indexOf(this.topic),true)
    },580)
  }
  get duration(){return Math.round((Date.now()-this.startTime)/1000)}
  private cues=new Map<string,{at:number;until:number}>()
  private streamAt?:number
  private officerAt?:number
  private officerId=''
  private queued:ArrayBuffer[]=[]
  private pendingEnd?:{clip?:string}
  private playChunk(chunk:ArrayBuffer){
    const at=this.sound.queuePCM(chunk)
    if(this.streamAt===undefined)this.streamAt=at
  }
  private completeStream(end:{clip?:string}){
    if(!this.companyId){this.pendingEnd=end;return}
    this.receiving=false
    this.pendingEnd=undefined
    if(!this.buffer||this.streamAt===undefined){this.fallback(true);return}
    this.cue(this.companyId,this.streamAt,this.sound.startAt)
    const id=this.companyId
    if(end.clip)this.alter(id,{clip:end.clip})
    this.later(()=>this.finish(),this.sound.remaining+50)
  }
  private cue(id:string,at:number,until:number){
    this.cues.set(id,{at,until})
  }
  private play(id:string,clip:AudioBuffer){
    const at=this.sound.queue(clip)
    this.cue(id,at,at+clip.duration)
  }
  heard(line:Dialogue){
    if((line.kind!=='recorded'&&line.kind!=='live')||this.sound.ctx.state!=='running')return line.text
    const cue=this.cues.get(line.id)
    const at=cue?.at??(line.id===this.companyId?this.streamAt:line.id===this.officerId?this.officerAt:undefined)
    if(at==null)return ''
    // Use the audio device's clock. The service can finish its transcript
    // several seconds before its last packet has been heard on a laptop.
    const seconds=this.sound.ctx.currentTime-at
    if(seconds<-.03)return ''
    const n=cue?Math.round((seconds+.26)/Math.max(.1,cue.until-cue.at)*line.text.length)+1:Math.floor((seconds+.2)*5.35)+1
    return line.text.slice(0,Math.max(0,n))
  }
  patch(p:Partial<CallState>){
    if(this.stopped)return
    this.data={...this.data,...p};this.onState(this.data)
  }
  later(fn:()=>void,delay:number){
    const version=this.version
    const timer=window.setTimeout(()=>{
      this.timers.delete(timer)
      if(!this.stopped&&version===this.version)fn()
    },Math.max(0,delay))
    this.timers.add(timer)
  }
  envelope(speaker:Dialogue['speaker'],text:string,kind:Dialogue['kind']):Dialogue{
    return {id:id(),speaker,text,kind,offset:this.duration}
  }
  line(l:Dialogue){
    this.patch({lines:[...this.data.lines,l],active:l.id})
  }
  alter(key:string,p:Partial<Dialogue>){
    this.patch({lines:this.data.lines.map(l=>l.id===key?{...l,...p}:l)})
  }
  finish(){
    this.receiving=false
    const last=this.data.lines.findLast(l=>l.speaker==='company'&&!l.cut)
    const askForPerson=!!(this.supervised&&last&&!this.managed&&last.id!==this.acceptedLead&&/(?:和|跟|请|让|找).{0,9}(?:负责人|真人|专员|经办人).{0,12}(?:说|聊|谈|接听|接电话|沟通|对接)|(?:能|方便|麻烦).{0,5}(?:转人工|换个人)/.test(last.text))
    if(askForPerson){this.guided=false;this.patch({phase:'idle',active:'',caption:'',next:undefined,requestLead:true});return}
    const assigned=this.directive
    const pending=this.follow(this.data.lines).next
    const next=!this.asCompany&&this.guided&&(assigned?{...assigned,reason:'按新问题追问'}:pending)
    this.patch({phase:'idle',active:'',caption:'',next:next?next.reason:undefined,requestLead:false})
    if(next){
      this.later(()=>{
        if(this.guided&&this.data.phase==='idle'){
          const actual=this.directive??next
          this.directive=undefined
          void this.ask(actual.text,actual.idx,true)
        }
      },750)
    }
  }
  supervised=false
  /** Keep the company speaking when the officer takes over. A question from
   * the guide may be interrupted, and its clipped words cannot become facts. */
  takeOver(){
    if(this.stopped||this.asCompany)return
    this.managed=true;this.guided=false;this.directive=undefined
    const last=this.data.lines.findLast(l=>l.speaker==='company')
    this.acceptedLead=last?.id??''
    if(this.data.phase==='asking'||this.data.phase==='connecting')this.interrupt()
    this.patch({next:undefined,requestLead:false})
  }
  giveBack(){
    if(this.stopped||this.asCompany)return
    this.stopMic();this.managed=false;this.guided=true
    // Re-enter the existing survey from its own evidence, not a scripted index.
    if(['asking','speaking','waiting'].includes(this.data.phase))return
    if(!this.data.lines.some(l=>l.speaker==='company'&&!l.cut&&!!l.text)){
      void this.ask(this.topic,prompts.indexOf(this.topic),true)
      return
    }
    this.finish()
  }
  delegate(text:string){
    if(!text.trim()||this.stopped)return
    if(this.managed||this.asCompany){void this.ask(text);return}
    const idx=prompts.indexOf(text)
    this.guided=true
    if(['asking','waiting','speaking'].includes(this.data.phase)){
      this.directive={text,idx}
      return
    }
    this.directive=undefined
    void this.ask(text,idx,true)
  }
  connect(book:string,org:string,retry=0){
    const sock=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/voice')
    sock.binaryType='arraybuffer'
    this.ws=sock
    const closed=()=>{
      if(this.stopped||sock!==this.ws)return
      if(!retry&&this.data.mode==='pending'&&this.duration<4){
        this.ws=undefined
        if(sock.readyState<2)sock.close()
        window.setTimeout(()=>{if(!this.stopped&&!this.ws&&this.data.mode==='pending')this.connect(book,org,retry+1)},630)
      }else this.fallback()
    }
    sock.onopen=()=>sock.send(JSON.stringify({type:'start',book,org,asCompany:this.asCompany,topic:this.topic.slice(0,700)}))
    sock.onmessage=event=>{
      if(this.stopped||sock!==this.ws)return
      if(typeof event.data!=='string'){
        if(this.receiving&&!this.skip){
          this.lastPacket=performance.now()
          if(!this.companyId)this.queued.push(event.data)
          else this.playChunk(event.data)
        }
        return
      }
      const e=JSON.parse(event.data)
      switch(e.type){
        case 'ready': this.patch({mode:'live'});break
        case 'offline':closed();break
        case 'listening':{
          this.interrupt(false)
          this.patch({phase:'listening',caption:'正在听…'})
          break
        }
        case 'heard':
          this.expects=true;this.skip=false;this.patch({phase:'waiting',caption:''});break
        case 'user_part':
          this.patch({caption:e.text||'正在听…'});break
        case 'user_text':{
          const str=String(e.text??'').trim()
          if(!str)break
          const ln=this.envelope(this.asCompany?'company':'officer',str,'mic')
          this.lastQuestion=str
          const lines=[...this.data.lines]
          const idx=lines.findIndex(l=>l.id===this.companyId)
          if(idx>=0&&(this.receiving||this.data.phase==='speaking'))lines.splice(idx,0,ln)
          else lines.push(ln)
          this.patch({caption:'',lines});break
        }
        case 'begin':{
          if(!this.expects&&this.skip)return
          this.streamAt=undefined;this.queued=[];this.pendingEnd=undefined
          this.receiving=true;this.expects=false
          this.skip=false
          this.companyId=''
          const begin=()=>{
            if(!this.receiving||this.skip||this.companyId)return
            const l=this.envelope(this.asCompany?'officer':'company',this.buffer,'live')
            this.companyId=l.id
            this.line(l)
            this.patch({phase:'speaking',caption:''})
            for(const chunk of this.queued)this.playChunk(chunk)
            this.queued=[]
            if(this.pendingEnd)this.completeStream(this.pendingEnd)
          }
          this.buffer=''
          // A connected socket can go silent before the first packet or in
          // the middle of a sentence. Never commit that partial turn.
          this.lastPacket=performance.now()
          const watch=()=>{
            if(!this.receiving||this.skip||this.data.mode!=='live')return
            const wait=Math.max(7000-(performance.now()-this.lastPacket),this.sound.remaining+100)
            if(wait<=130)return this.fallback(true)
            this.later(watch,wait)
          }
          this.later(watch,7000)
          this.later(()=>{if(this.receiving&&!this.skip)this.fallback(true)},22000)
          if(this.data.phase==='asking'&&this.sound.remaining>45)this.later(begin,this.sound.remaining)
          else begin()
          break
        }
        case 'delta':{
          if(!this.receiving||this.skip)return
          this.buffer+=e.text
          if(this.companyId)this.alter(this.companyId,{text:this.buffer})
          break
        }
        case 'end':{
          const was=this.receiving
          if(!was||this.skip||e.cut){
            if(was&&e.cut)this.interrupt(false)
            break
          }
          this.completeStream(e)
          break
        }
      }
    }
    sock.onclose=closed
    sock.onerror=closed
  }
  buffer=''
  private lastPacket=0
  fallback(force=false){
    if(this.stopped||this.data.mode==='offline')return
    this.guide?.dispose()
    this.guide=undefined
    const old=this.ws
    this.ws=undefined
    old?.close()
    this.stopMic()
    this.patch({mode:'offline'})
    // If a reply was buffered early, allow the question already playing to
    // finish. No part of that reply has been shown or heard yet.
    if(this.data.phase==='asking'&&(this.expects||this.receiving)&&!this.companyId){
      this.queued=[];this.pendingEnd=undefined;this.receiving=false;this.expects=false;this.skip=true
      void this.local(this.lastQuestion)
      return
    }
    if(this.data.phase==='waiting'||this.receiving||force){
      if(this.receiving||force){
        this.interrupt(false,true)
        this.patch({phase:'waiting'})
      }
      void this.local(this.lastQuestion)
    }
  }
  deliver(text:string,retry=0){
    if(this.stopped)return
    if(this.data.mode==='live'&&this.ws?.readyState===WebSocket.OPEN){
      this.expects=true
      this.ws.send(JSON.stringify({type:'say',text}))
      this.later(()=>{
        if(this.data.mode==='live'&&this.expects&&(this.data.phase==='waiting'||this.data.phase==='asking'))this.fallback(true)
      },9300)
    }else if(this.data.mode==='pending'&&retry<25){
      this.later(()=>this.deliver(text,retry+1),180)
    }else{
      if(this.data.mode==='pending')this.fallback()
      else void this.local(text)
    }
  }
  async local(text:string){
    if(this.asCompany){await this.localInterviewer();return}
    const second=prompts.indexOf(this.topic)
    const index=!this.story?-1:second===3?(/首检|送检|检验报告|试装/.test(text)?3:-1):second===4?(/到仓|入库|采收高峰/.test(text)?4:-1):second===5?(/大货|采购|下单|下过/.test(text)?5:-1):topicIndex(text)
    const version=this.version
    if(index<0){
      this.later(()=>{
        this.line(this.envelope('company','这点手头没有准数，我得回去核实一下。','offline'))
        this.finish()
      },this.sound.remaining+450)
      return
    }
    let clip:AudioBuffer|undefined
    try{clip=await this.sound.fetchClip('say'+index)}catch{}
    if(this.stopped||version!==this.version)return
    this.later(()=>{
      const response=this.envelope('company',replies[index],clip?'recorded':'offline')
      if(clip)response.clip='say'+index
      this.companyId=response.id;this.line(response)
      this.patch({phase:'speaking'})
      if(clip)this.play(response.id,clip)
      this.later(()=>this.finish(),this.sound.remaining+(clip?0:1500))
    },this.sound.remaining+320)
  }
  async localInterviewer(){
    const answered=this.data.lines.filter(l=>l.speaker==='company'&&!l.cut)
    const step=answered.length
    const version=this.version
    const suggestions=this.follow(this.data.lines)
    const text=step===0?this.topic:suggestions.next?.text??suggestions.choices[0]?.text??'谢谢，我把刚才的情况记下了。还有需要纠正的吗？'
    const idx=prompts.indexOf(text)
    let clip:AudioBuffer|undefined
    if(idx>=0)try{clip=await this.sound.fetchClip('ask'+idx)}catch{}
    if(this.stopped||version!==this.version)return
    this.later(()=>{
      const line=this.envelope('officer',text,clip?'recorded':'offline')
      if(clip)line.clip='ask'+idx
      this.line(line)
      this.patch({phase:'speaking'})
      if(clip)this.play(line.id,clip)
      this.later(()=>this.finish(),clip?this.sound.remaining:550)
    },180)
  }
  async ask(text:string,clipIdx=-1,auto=false,aloud=false){
    if(!text.trim()||this.stopped)return
    this.interrupt(true,auto)
    this.skip=false
    void this.sound.ctx.resume()
    const version=this.version
    this.lastQuestion=text.trim()
    const voice=!this.asCompany&&(auto||aloud||clipIdx>=0)
    if(voice&&this.guide){
      this.patch({phase:'asking',active:'',caption:'',next:undefined})
      const live=this.envelope('officer','','live')
      this.officerAt=undefined;this.officerId=live.id
      let started=false,words=''
      const result=await this.guide.speak(this.lastQuestion,chunk=>{
        if(this.stopped||version!==this.version)return
        const start=this.sound.queuePCM(chunk)
        if(!started){
          started=true;this.officerAt=start
          this.line({...live,text:words,offset:this.duration})
        }
      },text=>{
        if(this.stopped||version!==this.version)return
        words=text
        if(started)this.alter(live.id,{text})
      })
      if(this.stopped||version!==this.version)return
      if(result&&started&&this.officerAt!==undefined){
        this.cue(live.id,this.officerAt,this.sound.startAt)
        this.alter(live.id,result)
        this.lastQuestion=result.text
        this.passQuestion()
        return
      }
      if(started){
        this.sound.stop()
        this.alter(live.id,{cut:true,text:words+'…'})
      }
    }
    const ln=this.envelope(this.asCompany?'company':'officer',this.lastQuestion,clipIdx>=0?'recorded':voice?'offline':'typed')
    if(clipIdx>=0)ln.clip='ask'+clipIdx
    this.line(ln)
    this.patch({phase:'asking',caption:'',next:undefined})
    let clip:AudioBuffer|undefined
    if(clipIdx>=0)try{clip=await this.sound.fetchClip('ask'+clipIdx)}catch{}
    if(this.stopped||version!==this.version)return
    if(clip)this.play(ln.id,clip)
    else if(clipIdx>=0)this.alter(ln.id,{clip:undefined,kind:'offline'})
    this.passQuestion()
  }
  private passQuestion(){
    const delay=this.sound.remaining
    this.later(()=>{
      if(this.data.phase==='asking')this.patch({phase:'waiting',active:''})
    },delay)
    this.later(()=>this.deliver(this.lastQuestion),Math.max(0,delay-1400))
  }
  interrupt(cancel=true,auto=false){
    this.version++
    this.guide?.cancel()
    if(!auto){this.guided=false;this.directive=undefined}
    if(cancel&&(this.receiving||this.data.phase==='waiting'||this.data.phase==='asking')&&this.ws?.readyState===WebSocket.OPEN)this.ws.send(JSON.stringify({type:'stop'}))
    this.sound.stop()
    if(this.data.active&&['asking','speaking'].includes(this.data.phase)){
      const line=this.data.lines.find(x=>x.id===this.data.active)!
      const text=this.heard(line)
      if(text.trim())this.alter(line.id,{cut:true,text:text+(text.length<line.text.length?'…':''),clip:undefined})
      else this.patch({lines:this.data.lines.filter(x=>x.id!==line.id)})
    }
    this.receiving=false;this.expects=false;this.skip=true;this.companyId='';this.buffer='';this.queued=[];this.pendingEnd=undefined
    this.patch({phase:'idle',active:'',caption:'',next:undefined})
  }
  mute(){
    this.sound.volume.gain.setTargetAtTime(this.data.muted?1:0,this.sound.ctx.currentTime,.012)
    this.patch({muted:!this.data.muted})
  }
  stopMic(){
    this.listenStream?.getTracks().forEach(t=>t.stop())
    this.worklet?.disconnect()
    this.micMeter?.disconnect();this.micMeter=undefined
    if(this.micContext&&this.micContext.state!=='closed')void this.micContext.close()
    this.listenStream=undefined;this.micContext=undefined
    this.patch({mic:'off'})
  }
  async toggleMic(){
    if(this.data.mic!=='off')return this.stopMic()
    if(this.data.mode!=='live')return
    this.guided=false
    this.patch({mic:'request'})
    try{
      const stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:true,noiseSuppression:true,autoGainControl:true}})
      if(this.stopped||this.data.mode!=='live'||String(this.data.mic)!=='request'){
        stream.getTracks().forEach(t=>t.stop());return
      }
      this.listenStream=stream
      const ctx=this.micContext=new AudioContext()
      await ctx.audioWorklet.addModule('/capture.js')
      if(this.stopped||this.micContext!==ctx)return
      await ctx.resume()
      this.worklet=new AudioWorkletNode(ctx,'mz-capture')
      const s=ctx.createMediaStreamSource(stream)
      this.micMeter=ctx.createAnalyser();this.micMeter.fftSize=256
      s.connect(this.micMeter).connect(this.worklet).connect(ctx.destination)
      this.worklet.port.onmessage=e=>{
        if(this.data.mic==='on'&&this.ws?.readyState===WebSocket.OPEN&&this.ws.bufferedAmount<250000)this.ws.send(e.data)
      }
      this.patch({mic:'on'})
    }catch{
      this.stopMic()
      this.warning('麦克风不可用，可输入问题或选择追问')
    }
  }
  dispose(){
    this.stopped=true;this.version++
    this.guide?.dispose()
    this.stopMic()
    this.sound.close()
    this.ws?.close()
    for(const timer of this.timers)clearTimeout(timer)
  }
}
