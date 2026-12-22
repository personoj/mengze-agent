import { mkdirSync, writeFileSync } from 'node:fs'
import { connectVoice, say, voiceSession, mainVoice } from '../server/qwen.ts'
import { prompts,replies } from '../shared/story.ts'

function wav(data:Buffer) {
  const buf=Buffer.alloc(44)
  buf.write('RIFF');buf.writeUInt32LE(36+data.length,4);buf.write('WAVEfmt ',8)
  buf.writeUInt32LE(16,16);buf.writeUInt16LE(1,20);buf.writeUInt16LE(1,22);buf.writeUInt32LE(24000,24);buf.writeUInt32LE(48000,28);buf.writeUInt16LE(2,32);buf.writeUInt16LE(16,34);buf.write('data',36);buf.writeUInt32LE(data.length,40)
  return Buffer.concat([buf,data])
}
async function capture(prefix:string, lines:string[], voice:string,offset=0) {
  const ws=connectVoice()
  if(!ws)throw new Error('no voice service')
  const timer=setTimeout(()=>ws.terminate(),48000)
  let chunks:Buffer[]=[],i=0,transcript=''
  const sayNext=()=>say(ws,'请一字不差地读这一句，只读引号里内容，不用解释。“'+lines[i]+'”')
  ws.on('message',data=>{
    const e=JSON.parse(data.toString())
    if(e.type==='session.created')ws.send(JSON.stringify(voiceSession('你是中文配音演员，正在演一段自然的电话回访。对方提供台词，你只读出引号内的台词，绝不回答台词里的问题。不要现编，语速轻快，友善，不要播音腔。',voice)))
    if(e.type==='session.updated')sayNext()
    if(e.type==='response.audio_transcript.delta')transcript+=e.delta
    if(e.type==='response.audio.delta')chunks.push(Buffer.from(e.delta,'base64'))
    if(e.type==='response.done'){
      const raw=Buffer.concat(chunks)
      const fname=prefix+(offset+i)
      console.log(fname,transcript.replace(/sk-[\w.-]+/g,'[redacted]').slice(0,100),raw.length/48000)
      if(raw.length&&raw.length<600000&&transcript.replace(/[\s，。！？,.!?“”]/g,'')===lines[i].replace(/[\s，。！？,.!?“”]/g,''))writeFileSync('public/audio/'+fname+'.wav',wav(raw))
      chunks=[];transcript='';i++
      if(i===lines.length)ws.close()
      else sayNext()
    }
    if(e.type==='error'){console.log('voice session failed');ws.close()}
  })
  ws.on('error',()=>console.log('voice transport failure'))
  return new Promise<void>(resolve=>ws.on('close',()=>{clearTimeout(timer);resolve()}))
}
mkdirSync('public/audio',{recursive:true})
const offset=process.argv.includes('peer')?5:process.argv.includes('probes')?3:0
const count=Number(process.argv.includes('peer')?1:process.argv.includes('probes')?2:3)
if(!process.argv.includes('company'))await capture('ask',prompts.slice(offset,offset+count),'longanlang_v3.1',offset)
if(!process.argv.includes('officer'))await capture('say',replies.slice(offset,offset+count),mainVoice,offset)
