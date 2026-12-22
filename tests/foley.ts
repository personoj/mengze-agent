import {rate,synth} from '../shared/foley.ts'
import {writeFileSync, mkdirSync} from 'node:fs'
import assert from 'node:assert/strict'
const arr=new Float32Array(rate*10)
function lay(t:number,src:Float32Array){
  let j=Math.floor(rate*t)
  for(const x of src)arr[j++]+=x
}
lay(.13,synth('confirm'))
for(let i=0;i<6;i++)lay(.95+.227*i,synth('sheet',i))
lay(1.386,synth('gate'))
lay(2.65,synth('choose'))
lay(2.91,synth('latch'))
lay(3.29,synth('feed'))
lay(6.32,synth('resolve'))
lay(7.64,synth('slide'))
lay(8.61,synth('hold'))
const peak=arr.reduce((a,v)=>Math.max(a,Math.abs(v)),0)
const rms=Math.sqrt(arr.reduce((a,v)=>a+v*v,0)/arr.length)
assert.ok(peak<=.41&&rms>.002)
console.log('peak, RMS dBFS',[peak,rms].map(x=>Math.round(20*Math.log10(x))))
const pcm=new Int16Array(arr.length)
for(let k=0;k<arr.length;k++)pcm[k]=Math.round(32767*arr[k])
mkdirSync('tmp',{recursive:true})
writeFileSync('tmp/sound-test.pcm',new Uint8Array(pcm.buffer))
