export type Id = string
export type Metric =
  | 'landed' | 'gross' | 'open' | 'bound' | 'capacity' | 'gate' | 'space' | 'power' | 'needSpace' | 'needPower'
  | 'lead' | 'goal' | 'slots' | 'batchHours' | 'retrofitDays' | 'newDays' | 'trialDays' | 'trialCost'
  | 'outputBefore' | 'output' | 'shareBefore' | 'share' | 'operating' | 'occupancy'
  | 'supply' | 'demand' | 'progress' | 'bulk' | 'note'
export type Trust = 'verified' | 'reported' | 'inferred'
export type Origin = '走访' | '语音回访' | '资料摘录' | '园区台账' | '项目记录' | '人工核对' | '测算假设' | '补充记录'
export type OrgKind = '本地企业' | '园区' | '招商线索' | '服务机构' | '产业部门'
export type ModelId = 'deepseek-flash' | 'deepseek-v4-pro' | 'local'
export interface Rules {
  occupancy: number
  operating: number
  localShare: number
  common: number
  samples: number
}
export interface Industry {
  id: Id
  name: string
  aliases: string[]
  line: string
  unit: string
  process: string
  solution: string
  service: string
  mode: 'upper' | 'confirmed'
  rules?: Rules
  about: string
}
export interface Organization {
  id: Id
  sid: Id
  name: string
  kind: OrgKind
  place: string
  person: string
  about: string
}
export interface Fact {
  id: Id
  sid: Id
  org: Id
  metric: Metric
  value: string | number
  trust: Trust
  date: string
  days: number
  origin: Origin
  source: string
  scope: string
  quote: string
  replaces: Id[]
  interview?: Id
  correction?: { prior: string|number, note?:string }
  url?: string
  createdAt: string
  actor: string
}
export interface Draft {
  correction?: Fact['correction']
  org: Id
  metric: Metric
  value: string | number
  trust: Trust
  date: string
  days: number
  origin: Origin
  source: string
  scope: string
  quote: string
  url?: string
  resolution: 'replace' | 'alongside'
}
export type Intent = 'fit' | 'host' | 'target' | 'path' | 'verify' | 'subject' | 'compare' | 'study' | 'general'
export interface Plan {
  /** Origin of the particular geographic direction, if the question refers to it. */
  contextInquiry?:Id
  sid: Id
  intent: Intent
  org?: Id
  capacity?: number
  gate?: number
  needPower?: number
  needSpace?: number
  supplyPower?: number
  supplySpace?: number
  plusPower?: number
  plusSpace?: number
  transfers?: Record<Id, number>
  /** Unattributed prospective demand. Never a revision to an existing buyer. */
  supplement?: number
  open?: number
  compare?: Id[]
  countyTrial?: Partial<Pick<StudyInputs,'firmEnd'|'gdpEnd'|'flowMean'>> & {
    firms?:'down'|'notUp'|'flat'
    flow?:'positive'|'negative'|'notPositive'
  }
  periodNote?:string
  gapPower?:number
  gapSpace?:number
  tools: ToolName[]
}
export type ToolName = '查本地记录' | '算订单覆盖率' | '核对园区余量' | '找对接对象' | '比较补链路径' | '查证据缺口' | '看产业联系' | '排任务顺序' | '算县域分型' | '回查历次研判' | '查流空间联系' | '查规划与任务'
export interface SourceTool {
  pair?: {inquiry:Id,baseline:Version,latest:Version,cause?:Id,action?:Id,holding:string}
  name: ToolName
  text: string
  refs: Id[]
}
export interface Turn {
  id: Id
  at: string
  q: string
  answer: string
  model: ModelId
  refs: Id[]
  tools: SourceTool[]
  basedOn: string
  plan?: Plan
  routeModel?: ModelId
}
export interface Inquiry {
  id: Id
  sid: Id
  question: string
  plan: Plan
  createdAt: string
  turns: Turn[]
  versions: Version[]
  disposition?: { kind: '采纳' | '暂缓' | '另作判断', reason: string, at: string, version: Id }
}
export type Verdict = 'hold' | 'check' | 'prepare' | 'meet' | 'blocked'
export interface Version {
  id: Id
  at: string
  reason: string
  verdict: Verdict
  title: string
  line: string
  next: string
  load: number | null
  volume: number
  verifiedVolume: number
  threshold: number | null
  capacity: number | null
  gate: number | null
  signature: string
  refs: Id[]
}
export interface Dialogue {
  id: Id
  speaker: 'officer' | 'company'
  text: string
  kind: 'live' | 'recorded' | 'typed' | 'mic' | 'offline'
  cut?: boolean
  clip?: string
  offset: number
}
export interface Interview {
  id: Id
  sid: Id
  org: Id
  inquiry?: Id
  at: string
  duration: number
  lines: Dialogue[]
  correctionNote?: string
}
export type ActionKind = 'pilot' | 'verify' | 'meet' | 'upgrade' | 'monitor' | 'custom'
export type Delivery={org:Id,days:number,passed:boolean,note:string}
export interface OrderReview {
  day:string
  quantity:number
  peak:boolean
  source:string
  note:string
  agreed?:number
  received?:number
}
export interface Outcome {
  transaction?:OrderReview
  orderFact?:Id
  purchaseFact?:Id
  deliveries?:Delivery[]
  at: string
  summary: string
  days?: number
  count?: number
  cost?: number
  pass?: number
}
export interface Action {
  id: Id
  sid: Id
  inquiry?: Id
  org?: Id
  title: string
  owner: string
  due: string
  createdAt: string
  kind: ActionKind
  note: string
  refs: Id[]
  status: 'open' | 'done' | 'paused' | 'withdrawn'
  target?: number
  baseline?: number
  plannedCost?: number
  followTrial?: Id
  recheckOf?: Id
  repeatOf?: Id
  plannedSamples?: number
  plannedHours?: number
  participants?: Id[]
  outcome?: Outcome
  version?: Id
}
export interface Diary {
  id: Id
  sid: Id
  at: string
  actor: string
  title: string
  detail: string
  inquiry?: Id
  org?: Id
  action?: Id
  refs: Id[]
}
export interface Observation {
  id: Id
  sid: Id
  at: string
  reason: string
  type: string
  focus: string
  issue: string
  message: string
  firms: Id[]
  within?: Id[]
  refs: Id[]
  wait: number|null
  target: number|null
  growth: number|null
  share: number|null
  operating: number|null
  occupancy: number|null
  proposal: string
  action?: Id
  score: number
  signature: string
}
export type StudyInputs={
  firstYear:number
  lastYear:number
  firmStart:number|null
  firmEnd:number|null
  gdpStart:number|null
  gdpEnd:number|null
  flowStart:number
  flowEnd:number
  flowMean:number|null
  source:string
}
export type Study=StudyInputs & {id:Id,at:string,actor:string}
export interface Book {
  directions?:import('./flows.ts').DirectionMemo[]
  targets?:import('./planning.ts').Target[]
  papers?:import('./planning.ts').Annotated[]
  readings?:import('./planning.ts').ReadingLog[]
  assignments?:import('./mandate.ts').Assignment[]
  handoffs?:import('./relay.ts').Transfer[]
  studies?:Study[]
  id: Id
  rev: number
  name: string
  area: string
  demo: boolean
  owner: string
  model: ModelId
  createdAt: string
  updatedAt: string
  asOf: string
  sectors: Industry[]
  orgs: Organization[]
  facts: Fact[]
  inquiries: Inquiry[]
  interviews: Interview[]
  actions: Action[]
  diary: Diary[]
  observations?: Observation[]
}
export type BookHead=Pick<Book,'id'|'name'|'area'|'demo'|'updatedAt'|'owner'|'rev'> & {
  industries:string[]
  latest:string
  calls:number
  open:number
}
export interface Boot {
  book: Book
  books: BookHead[]
  status: { text: boolean, voice: boolean, voiceModel: string }
}
