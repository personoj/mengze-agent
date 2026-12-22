import { readFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

// Closed set of providers. No caller may supply a credential path, host or key.
export function credential(provider: 'deepseek' | 'dashscope'): string | undefined {
  if (process.env.MENGZE_OFFLINE === '1') return
  try {
    const label = provider === 'deepseek' ? /(?:^|[^a-z])deepseek(?![a-z])/i : /(?:^|[^a-z])dashscope(?![a-z])/i
    const rows = readFileSync(join(homedir(), 'Desktop', 'apikey.txt'), 'utf8')
      .split(/\r?\n/).filter(row => label.test(row) && !/^\s*#/.test(row))
    if (rows.length !== 1) return
    const tokens = rows[0].match(/\bsk-[A-Za-z0-9_.-]{16,}/g)
    if (tokens?.length === 1) return tokens[0]
  } catch { /* optional local credentials */ }
}

export const voiceModel = 'qwen-audio-3.1-realtime-flash'
export const voiceURL = 'wss://dashscope.aliyuncs.com/api-ws/v1/realtime?model=' + voiceModel
export const textURL = 'https://api.deepseek.com/chat/completions'
