/**
 * The simulated officer has an independent speech stream. It receives one
 * approved question at a time and never has access to the microphone.
 */
type AudioTurn={text:string,clip?:string}
type Channel={
  draft:string
  text:string
  bytes:number
  sent:boolean
  begin:boolean
  timer:number
  data:(chunk:ArrayBuffer)=>void
  words:(s:string)=>void
  complete:(r?:AudioTurn)=>void
}
export class QuestionVoice{
  private ws?:WebSocket
  private ready=false
  private book:string
  private org:string
  private current?:Channel
  private dead=false
  private tried=false
  constructor(book:string,org:string){
    this.book=book;this.org=org
    this.start()
  }
  private start(){
    if(this.dead||this.ws)return
    const ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/api/voice')
    ws.binaryType='arraybuffer'
    this.ws=ws
    ws.onopen=()=>{if(ws===this.ws)ws.send(JSON.stringify({type:'start',book:this.book,org:this.org,guide:true}))}
    ws.onmessage=e=>{
      if(ws!==this.ws||this.dead)return
      const turn=this.current
      if(typeof e.data!=='string'){
        if(!turn||!turn.begin)return
        turn.bytes+=e.data.byteLength
        if(turn.bytes>48000*19)return this.fail()
        this.deadline(turn,4500)
        turn.data(e.data)
        return
      }
      try{
        const msg=JSON.parse(e.data)
        if(msg.type==='offline')return this.fail()
        if(msg.type==='ready'){this.ready=true;this.deliver();return}
        if(!turn)return
        if(msg.type==='begin')turn.begin=true
        if(msg.type==='delta'&&turn.begin){
          turn.text+=msg.text
          turn.words(turn.text)
        }
        if(msg.type==='end'&&turn.begin){
          if(!turn.bytes||!turn.text.trim()||msg.cut)return this.fail()
          this.current=undefined
          clearTimeout(turn.timer)
          turn.complete({text:turn.text.trim(),clip:msg.clip})
        }
      }catch{this.fail()}
    }
    ws.onclose=ws.onerror=()=>{if(this.ws===ws)this.fail()}
  }
  private deliver(){
    const turn=this.current
    if(!this.ready||!turn||turn.sent||this.ws?.readyState!==WebSocket.OPEN)return
    turn.sent=true
    this.ws.send(JSON.stringify({type:'say',text:turn.draft}))
  }
  private deadline(turn:Channel,duration:number){
    clearTimeout(turn.timer)
    turn.timer=window.setTimeout(()=>{if(this.current===turn){this.tried=true;this.fail()}},duration)
  }
  speak(draft:string,data:Channel['data'],words:Channel['words']){
    if(this.dead||this.current)return Promise.resolve(undefined)
    this.start()
    return new Promise<AudioTurn|undefined>(complete=>{
      const turn={draft,text:'',bytes:0,sent:false,begin:false,timer:0,data,words,complete}
      this.current=turn
      this.deadline(turn,3650)
      this.deliver()
    })
  }
  private fail(){
    const ws=this.ws
    const retry=!this.dead&&!this.ready&&!this.tried&&(!this.current||!this.current.sent)
    this.ws=undefined;this.ready=false
    if(ws&&ws.readyState<2)ws.close()
    if(retry){
      this.tried=true
      window.setTimeout(()=>{if(!this.dead&&this.current&&!this.ws)this.start()},720)
      return
    }
    const turn=this.current
    this.current=undefined
    if(turn){clearTimeout(turn.timer);turn.complete()}
  }
  cancel(){if(this.current){this.tried=true;this.fail()}}
  dispose(){this.dead=true;this.fail()}
}
