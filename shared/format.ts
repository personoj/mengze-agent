import type { Metric, Industry, Fact, Trust } from './types.ts'

export const id = () => crypto.randomUUID()
export const now = () => new Date().toISOString()
export const today = (t: string | number = Date.now()) => new Date(+new Date(t) + 8 * 36e5).toISOString().slice(0, 10)
export const plus = (d: string, n: number) => new Date(+new Date(d.slice(0,10)) + n * 864e5).toISOString().slice(0,10)
export const daysDiff = (d: string, base = today()) => Math.round((+new Date(d.slice(0,10)) - +new Date(base.slice(0,10))) / 864e5)
export const mmdd = (d: string) => { const s = d.length === 10 ? d : today(d); return Number(s.slice(5,7)) + '月' + Number(s.slice(8)) + '日' }
export const time = (d: string) => new Date(+new Date(d) + 8 * 36e5).toISOString().slice(11,16)
export const relative = (d: string, base = today()) => ({ '0': '今天', '1': '明天','2': '后天', '-1': '昨天' } as Record<string,string>)[daysDiff(d,base)] || mmdd(d)
export const fullDate = (d: string) => d.slice(0,4) + '年' + mmdd(d)
export const num = (n: number | null | undefined, digits = 1) => n == null ? '—' : n.toLocaleString('zh-CN', { maximumFractionDigits: digits })
export function pct(n:number|null|undefined,gate?:number|null){
  if(n==null)return '待核'
  const shown=+n.toFixed(1)
  if(gate!=null&&Math.abs(n-gate)>1e-10){
    if(n<gate&&shown>=gate)return '＜'+num(gate,4)+'%'
    if(n>gate&&shown<=gate)return '＞'+num(gate,4)+'%'
  }
  return num(n,gate===n?4:1)+'%'
}
export const trustWords: Record<Trust,string> = { verified: '已核实', reported: '一方陈述', inferred: '推测' }
export const recordKind=(f:Fact)=>f.correction?'经办人校订':f.trust==='reported'&&['走访','语音回访'].includes(f.origin)?'企业口述':trustWords[f.trust]
export const labels: Record<Metric,string> = {
  landed: '试单后首笔本地采购量', gross: '年外协总量', open: '年可转单量', bound: '客户锁定量', capacity: '年设计产能', gate: '最低订单覆盖率',
  space: '空余厂房', power: '可用电力', needSpace: '所需厂房', needPower: '用电需求',
  lead: '当前交期', goal: '期望交期', slots: '闲置机时', batchHours: '每批占用机时', retrofitDays: '技改周期', newDays: '新建周期', trialDays: '试点准备期', trialCost: '试点预算',
  outputBefore: '上期产业产值', output: '本期产业产值', shareBefore: '上期本地配套率', share: '本期本地配套率', operating: '项目投产率', occupancy: '厂房使用率',
  supply: '可供能力', demand: '具体需求', progress: '项目进展', bulk:'试单后采购反馈', note: '其他记录',
}
export const metrics = Object.keys(labels) as Metric[]
export function label(m: Metric, s?: Industry) {
  if (s && (m === 'lead' || m === 'goal')) return (m === 'lead' ? '当前' : '期望') + s.process + '周期'
  return labels[m]
}
export const isText = (m: Metric) => ['note','supply','demand','progress','bulk'].includes(m)
export const ratioKey = (m: Metric) => ['gate','shareBefore','share','operating','occupancy'].includes(m)
export const amountKey = (m: Metric) => ['landed','gross','open','bound','capacity'].includes(m)
export function unit(m: Metric, s: Industry) {
  if (isText(m)) return ''
  if (amountKey(m)) return s.unit
  if (ratioKey(m)) return '%'
  if (m === 'space' || m === 'needSpace') return '㎡'
  if (m === 'power' || m === 'needPower') return 'kVA'
  if (m === 'slots') return '小时/月'
  if (m === 'batchHours') return '小时/批'
  if (m === 'trialCost') return '万元'
  if (m === 'output' || m === 'outputBefore') return '亿元'
  return '天'
}
export const displayValue = (f: Pick<Fact,'value'|'metric'>, s: Industry) => typeof f.value === 'number' ? num(f.value, 3)+unit(f.metric, s) : f.value
export const currentFacts = (facts: Fact[]) => {
  const ids = new Set(facts.flatMap(f=>f.replaces))
  return facts.filter(f => !ids.has(f.id))
}
export const expired = (f: Fact, day = today()) => f.days > 0 && daysDiff(day,f.date)>f.days
export function validNumber(m: Metric, value: number) {
  return Number.isFinite(value) && value >= 0 && value <= (ratioKey(m) ? 100 : 1e10) && (!['capacity', 'gate', 'batchHours'].includes(m) || value>0)
}
export const compact = <T>(xs: Array<T | null | undefined | false | ''>): T[] => xs.filter(Boolean) as T[]
export const unique = <T>(xs:T[]) => [...new Set(xs)]
export const voiceSeed = 'hechuan'
