import WebSocket from 'ws'
import { credential, voiceURL } from './credentials.ts'

export const mainVoice = 'longanqian_v3.1'
export function connectVoice() {
  const key = credential('dashscope')
  if (!key) return
  return new WebSocket(voiceURL, {
    headers: { Authorization: 'Bearer ' + key },
    handshakeTimeout: 8500, maxPayload: 4 * 1024 * 1024,
    followRedirects: false, perMessageDeflate: false,
  })
}
export const voiceSession = (instructions: string, voice = mainVoice) => ({
  type: 'session.update',
  session: {
    modalities: ['audio', 'text'],
    voice, instructions, input_audio_format: 'pcm', output_audio_format: 'pcm',
    input_audio_transcription: { language: 'zh', corpus: { vocabulary: { '禾川': 3, '云梦': 3, '转单': 3, '打样': 3, '软包装': 3 } } },
    turn_detection: { type: 'server_vad', threshold: 0.54, silence_duration_ms: 650 },
  },
})
export const userEvent = (text: string) => ({
  type: 'conversation.item.create',
  item: { type: 'message', role: 'user', content: [{ type: 'input_text', text }] },
})
export const say = (ws: WebSocket, text: string) => {
  ws.send(JSON.stringify(userEvent(text)))
  ws.send(JSON.stringify({ type: 'response.create' }))
}
