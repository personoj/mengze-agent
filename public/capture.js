class CapturePCM extends AudioWorkletProcessor {
  constructor(){
    super()
    this.phase=0
    this.last=0
    this.count=0
    this.out=new Int16Array(640)
    this.n=0
  }
  process(inputs){
    const samples=inputs[0]?.[0]
    if(!samples)return true
    for(const s of samples){
      this.phase+=16000
      this.last+=s
      this.count++
      if(this.phase>=sampleRate) {
        this.phase-=sampleRate
        const v=Math.max(-1,Math.min(1,this.last/this.count))
        this.out[this.n++]=Math.round(v*(v<0?32768:32767))
        this.last=this.count=0
        if(this.n===this.out.length){
          this.port.postMessage(this.out.buffer,[this.out.buffer])
          this.out=new Int16Array(640)
          this.n=0
        }
      }
    }
    return true
  }
}
registerProcessor('mz-capture',CapturePCM)
