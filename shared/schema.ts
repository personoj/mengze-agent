import { z } from 'zod'
import { isText, metrics, validNumber } from './format.ts'
const text=(n=500)=>z.string().trim().min(1).max(n)
const optional=(n=500)=>z.string().trim().max(n)
const key=text(90)
const date=z.iso.date()
const actor=text(36)
const metric=z.enum(metrics)
const model=z.enum(['deepseek-flash','deepseek-v4-pro','local'])
const evidence = z.object({
  correction:z.object({prior:z.union([text(2000),z.number()]),note:optional(180).optional()}).optional(),
  org:key,metric,value:z.union([text(2000),z.number()]),trust:z.enum(['verified','reported','inferred']),
  date,days:z.int().min(0).max(3650),origin:z.enum(['走访','语音回访','资料摘录','园区台账','项目记录','人工核对','测算假设','补充记录']),
  source:text(200),scope:text(180),quote:text(3000),url:z.url({protocol:/^https?$/}).max(1500).optional(),resolution:z.enum(['replace','alongside'])
}).refine(f=>isText(f.metric)?typeof f.value==='string':typeof f.value==='number'&&validNumber(f.metric,f.value),'记录值或单位有误')
const line=z.object({id:key,speaker:z.enum(['officer','company']),text:text(3000),kind:z.enum(['live','recorded','typed','mic','offline']),cut:z.boolean().optional(),clip:z.string().max(48).optional(),offset:z.number().min(0).max(14400)})
const call=z.object({org:key,inquiry:key.optional(),duration:z.number().min(0).max(14400),lines:z.array(line).min(1).max(180),correctionNote:optional(180).optional()})
const ratio=z.number().min(0).max(100)
const rules=z.object({occupancy:ratio,operating:ratio,localShare:ratio,common:z.int().min(2).max(30),samples:z.int().min(1).max(100)})
const sector=z.object({name:text(36),aliases:z.array(text(24)).max(30),line:text(36),unit:text(12),process:text(20),service:text(40),solution:text(40),mode:z.enum(['upper','confirmed']),rules:rules.optional(),about:optional(300)})
export const createSchema=z.object({demo:z.boolean(),name:text(40),area:text(36),owner:actor,sector:sector.optional()})
const refs=z.array(key).max(300)
const range=z.number().min(0).max(1e9)
const member=z.object({sid:key,name:text(68),kind:z.enum(['本地企业','园区','招商线索','服务机构','产业部门']),person:optional(70),place:optional(60),about:optional(400)})
const quantity=z.number().min(0).max(1e10)
const period=z.number().min(.1).max(3660)
const transaction=z.object({
  day:date,quantity,source:text(200),note:text(800),peak:z.boolean(),
  agreed:period.optional(),received:period.optional(),
}).refine(t=>t.quantity>0?t.agreed!=null&&t.received!=null:t.agreed==null&&t.received==null,'请按本批订单分别填写约定与签收天数')
const result=z.object({transaction:transaction.optional(),deliveries:z.array(z.object({org:key,days:range,passed:z.boolean(),note:optional(200)})).max(30).optional(),summary:text(1000),days:range.optional(),count:z.int().min(1).max(1e6).optional(),cost:range.optional(),pass:z.int().min(0).max(1e6).optional()}).refine(r=>r.pass==null||(r.count!=null&&r.pass<=r.count),'通过批次不能超过总批次')
const actionFields={
  sid:key,inquiry:key.optional(),org:key.optional(),title:text(140),owner:actor,due:date,
  kind:z.enum(['pilot','verify','meet','upgrade','monitor','custom']),note:text(1500),refs,target:range.optional(),participants:refs.optional(),followTrial:key.optional(),recheckOf:key.optional(),repeatOf:key.optional(),
}
const year=z.int().min(1900).max(2200)
const positive=z.number().positive().max(1e10)
export const studySchema=z.object({firstYear:year,lastYear:year,firmStart:z.int().min(0).max(1e8).nullable(),firmEnd:z.int().min(0).max(1e8).nullable(),
  gdpStart:positive.nullable(),gdpEnd:positive.nullable(),flowStart:year,flowEnd:year,flowMean:z.number().min(-1e10).max(1e10).nullable(),source:text(150)
}).refine(i=>i.firstYear<i.lastYear&&i.flowStart<=i.flowEnd,'年度范围不符')
export const changes=z.discriminatedUnion('type',[
  z.object({type:z.literal('target'),goal:z.enum(['supply','opening','skills'])}),
  z.object({type:z.literal('read'),doc:key,used:z.boolean(),note:optional(220)}),
  z.object({type:z.literal('paper'),title:text(150),issuer:text(120),date,extent:text(140),url:z.union([z.url({protocol:/^https?$/}).max(1500),z.literal('')]),section:text(140),body:text(12000),index:z.int().min(0).max(11)}),
  z.object({type:z.literal('issue'),sid:key,question:optional(450).optional()}),
  z.object({type:z.literal('direction'),sid:key,inquiry:key,link:z.string().regex(/^[ln][0-9]{1,5}$/)}),
  z.object({type:z.literal('record'),items:z.array(evidence).min(1).max(500),call:call.optional(),reason:optional(240).optional(),task:key.optional()}),
  z.object({type:z.literal('study'),study:studySchema}),
  z.object({type:z.literal('profile'),owner:actor,model}),
  z.object({type:z.literal('handover'),sid:key,inquiry:key.optional(),to:actor,note:optional(320),existing:key.optional(),title:text(140)}),
  z.object({type:z.literal('industry'),sid:key.optional(),sector}),
  z.object({type:z.literal('org'),org:member,oid:key.optional()}),
  z.object({type:z.literal('decide'),inquiry:key,kind:z.enum(['采纳','暂缓','另作判断']),reason:text(800)}),
  z.object({type:z.literal('action'),...actionFields,adopt:z.boolean().optional()}),
  z.object({type:z.literal('editAction'),action:key,owner:actor,due:date,title:text(140),note:text(1500)}),
  z.object({type:z.literal('finish'),action:key,result}),
  z.object({type:z.literal('pause'),action:key,resume:z.boolean(),reason:text(240)}),
])
export type Command=z.infer<typeof changes>
export type NewBook=z.infer<typeof createSchema>
export type ActionDraft=Extract<Command,{type:'action'}>
export const changeRequest=z.object({book:key,rev:z.int().min(1),command:changes})
export const askRequest=z.object({book:key,rev:z.int().min(1),question:text(1800),inquiry:key.optional(),basis:key.optional(),sid:key.optional(),local:z.boolean().optional()})
export type AskRequest=z.infer<typeof askRequest>
export const extractRequest=z.object({book:key,rev:z.int().min(1),org:key,body:text(12000),call:z.boolean(),local:z.boolean().optional()})
