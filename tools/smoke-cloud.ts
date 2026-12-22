import { mkdirSync, writeFileSync } from 'node:fs'
import { credential, textURL } from '../server/credentials.ts'
import { connectVoice, voiceSession, say } from '../server/qwen.ts'

// Only synthetic data. Never print raw responses, errors, headers or keys.
const start = Date.now()
async function textCheck() {
  const key = credential('deepseek')
  if (!key) return console.log('deepseek: offline')
  try {
    const r = await fetch(textURL, { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
      body: JSON.stringify({
        model: 'deepseek-flash', thinking: {type:'disabled'}, max_tokens: 72,
        messages: [{role:'user',content:'演练。外协2400吨，其中客户锁定原厂1800吨，剩余可转单多少？只回复数字。'}],
      }) })
    console.log('deepseek', r.status, r.ok && (await r.json()).choices?.[0]?.message?.content?.includes('600') ? 'answer matches' : 'check required', Date.now()-start)
  } catch { console.log('deepseek: network or timeout') }
}
function voiceCheck() {
  const ws = connectVoice()
  if (!ws) return console.log('qwen: offline')
  const timer = setTimeout(() => ws.terminate(), 22000)
  const chunks: Buffer[] = []; let transcript = ''
  ws.on('message', data => {
    const e=JSON.parse(data.toString())
    if(e.type==='session.created') ws.send(JSON.stringify(voiceSession('你正在进行虚构的企业电话回访演练。你只扮演禾川食品采购经理周经理，年外协两千四百吨，其中一千八百吨是客户指定厂商，能转回本地的只有六百吨。直接用一句自然口语回答。', process.argv[2])))
    if(e.type==='session.updated') say(ws,'周经理您好，咱们这两千四百吨外协订单，明年能转回本地的有多少？')
    if(e.type==='response.audio_transcript.delta') transcript+=e.delta
    if(e.type==='response.audio.delta') {
      if (!chunks.length) console.log('first audio ms', Date.now()-start)
      chunks.push(Buffer.from(e.delta,'base64'))
    }
    if(e.type==='response.done'){
      const buf = Buffer.concat(chunks)
      console.log('qwen', e.response.status, chunks.length, 'chunks', (buf.length/48000).toFixed(2), 'seconds', 'answer matches', /六百|600/.test(transcript))
      if (buf.length) { mkdirSync('tmp',{recursive:true}); writeFileSync('tmp/smoke.pcm',buf) }
      ws.close()
    }
    if(e.type==='error'){console.log('qwen session error', /^[\w.]{1,60}$/.test(e.error?.code) ? e.error.code : 'other');ws.close()}
  })
  ws.on('unexpected-response',(_,r)=>{console.log('qwen HTTP',r.statusCode);r.destroy();ws.terminate()})
  ws.on('error',()=>console.log('qwen transport error'))
  ws.on('close',code=>{clearTimeout(timer);console.log('qwen closed',code)})
}
if (!process.argv[2]) void textCheck()
voiceCheck()
