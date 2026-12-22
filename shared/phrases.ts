import type {Anchor} from './anchors.ts'

// A lightweight visual cue. A silence contributes much less than a voiced
// frame. These estimates are for the moving underline, never evidence offsets.
export function speechMap(energy:number[]){
  let sum=0
  const weights=energy.map(x=>{
    sum+=Math.min(1,Math.max(.045,(x-.042)*4))
    return sum
  })
  return weights.map(x=>x/sum)
}
function lengthOf(line:string){
  return [...line.replace(/[ 、，。！？；：,“”‘’…,.!?「」\r\n：\t]/g,'').replace(/\d{1,10}(?:\.\d*)?/g,n=>{
    if(+n===0)return '〇'
    const digits=n.split('.')[0]
    const words=digits.replace(/0+$/,'').length
    return '数'.repeat(Math.max(1,words+Math.min(3,digits.length-words+(words>1?1:0))))
  })].length
}
function location(p:number,speech?:number[]){
  if(!speech?.length)return p
  const at=speech.findIndex(f=>f>=p)
  if(at<0)return 1
  const last=speech[at-1]||0
  return Math.min(1,(at+(p-last)/Math.max(.000001,speech[at]-last))/speech.length)
}
export function timingFor(text:string,range:Pick<Anchor,'start'|'end'>,speech?:number[]){
  const length=Math.max(1,lengthOf(text))
  const prior=lengthOf(text.slice(0,range.start))
  const word=lengthOf(text.slice(range.start,range.end))
  return {
    from:location(prior/length,speech),
    to:location((prior+word)/length,speech)
  }
}
