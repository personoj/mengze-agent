import type { Agent, Intent, Route, Seat, Tool } from '../../shared/meeting.ts'
import type { Book, Boot, Dialogue, Plan } from '../../shared/types.ts'
import type { Area, Direction, Family } from '../../shared/flows.ts'
export type { Agent, Intent, Route, Seat, Tool, Book, Boot }
export type Document = {name:string,text:string}
export type EvidenceKind = '年度可转'|'期间数量'|'外协总量'|'打样结果'|'供应意向'|'买方分配'|'交付回执'|'联系记录'|'资料摘录'|'待核口径'
export type Evidence = {
  id:string, sid:string, org?:string, kind:EvidenceKind, text:string, source:string,
  value?:number, unit?:string, scope:string, timestamp:number, session:string,
  approved?:boolean, receipt?:string, invalidates?:string, simulation?:boolean
  provider?:string, batch?:string, clearance?:boolean, buyerConfirmed?:boolean, accepted?:boolean,
  days?:number, batches?:number, passed?:boolean, due?:string
}
export type Geo = {scope:Area,kind:Family,dir:Direction,targets:string[],link?:string}
export type Frame = {
  sid:string, org?:string, intent:Intent, query:string, records:Evidence[], at:number,
  paper?:string, refs?:string[], geo?:Geo, trial?:Partial<Plan>, allocated?:number, focus?:string, countywide?:boolean
}
export type ToolCall = {
  id:string, type:Tool, title:string, summary:string, detail:string,
  frame:Frame, error?:string, active?:boolean
}
export type Choice = { kind:'call'|'save'|'assign'|'source'|'review', title:string, hint:string, org?:string, recordIds?:string[], resolved?:string, action?:string }
export type Minute = {
  sid:string, topic:string, owner:Agent, part:string, output:string, live:string,
  verdict?:string, label?:string, trial?:boolean, evidence?:string[],
  order?:{remaining:number,gate?:number,clearance:boolean,assigned:number}
}
export type Turn = {
  activity?:string, pending?:Tool
  id:string, time:number, from:Agent|'我'|'系统', text:string, docs?:Document[], tools?:ToolCall[],
  stage?:'picking'|'working'|'writing'|'complete'|'interrupted'|'failed',
  mode?:'deepseek'|'rules'|'fallback'|'simulation', selected?:'model'|'rules', decision?:Choice,
  phone?:{org:string,lines:Dialogue[],duration:number}, relation?:string, correction?:string, finding?:string
  handoff?:{source:Agent,id:string,detail:string}, minute?:Minute
}
export type Memo = {
  sid?:string, org?:string, buyer?:string, intent?:Intent, project?:boolean, noCall?:boolean,
  previous?:string, focus?:Agent, review?:boolean, assignment?:string, continuation?:string
  topic?:string, owner?:Agent, mandate?:string, localGoal?:boolean
}
export type Thread = {
  id:string, title:string, start:number, updated:number, seat:Seat, members:Agent[], turns:Turn[], memo:Memo
}
export type Assignment = {id:string,session:string,sid:string,owner:string,subject:string,created:number,due?:string,receiptId?:string}
export type Library = {threads:Thread[],records:Evidence[],tasks:Assignment[]}
export type View='home'|'chat'|'archive'|'flow'|'park'
export type Follow = 'off'|'live'|'paused'
export type OpenCall={org:string,sid:string,thread:string,question:string}
export type State=Library & {
  catalog?:Tool
  boot:Boot,view:View,thread?:string,seat:Seat,tool?:ToolCall,follow:Follow,
  local:boolean,collapse:boolean,notice?:string,call?:OpenCall,seedText?:string,seedDocs?:Document[],focusSid?:string,
  ask?:string,wide:boolean,approach?:'arriving'|'reveal'
}
export type Submission = { text:string, docs?:Document[], seat?:Seat, intent?:Intent, useSid?:string, choice?:'call'|'assign'|'save'|'ignore'|'source'|'review', trial?:Partial<Plan>, trialRecords?:Evidence[], allocated?:number, turnsFrom?:string, simulation?:boolean }
export const key=()=>crypto.randomUUID()
export const createThread=(seat:Seat,initial:string,sid?:string):Thread=>({
 id:key(),title:initial.replace(/^@[知微衡策观澜]{2}\s*/,'').trim().slice(0,42)||'新对话',start:Date.now(),updated:Date.now(),
 seat,members:seat==='联合会商'?[]:[seat],turns:[],memo:{sid}
})
export const current=(s:State)=>s.threads.find(t=>t.id===s.thread)
export const running=(t:Thread|undefined)=>!!t?.turns.some(r=>r.stage==='picking'||r.stage==='working'||r.stage==='writing')
export const inProgress=(t:Turn)=>t.stage==='picking'||t.stage==='working'||t.stage==='writing'

