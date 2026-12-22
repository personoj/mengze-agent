import { createContext, useContext } from 'react'
import type { Book, Boot, Draft, Dialogue, Metric } from '../shared/types.ts'
import type { ActionDraft, Command, NewBook } from '../shared/schema.ts'

export type View='flow'|'today'|'cases'|'insight'|'files'|'tasks'|'journal'
export type Route={view:View,id?:string,part?:string,focus?:string}
export const tabs: Record<View,string>={today:'今日',insight:'产业研判',cases:'招商决策',flow:'流空间',files:'地方档案',tasks:'行动簿',journal:'交接记录'}
export type CallData={org:string,inquiry?:string,duration:number,lines:Dialogue[]}
export type Panel=
  | {type:'pivot',inquiry:string,amount?:number,mode:'why'|'measure',hint?:string}
  | {type:'hold',inquiry:string}
  | {type:'issueSlip',inquiry:string}
  | {type:'literature',id?:string}
  | {type:'addPaper'}
  | {type:'flowInfo',link?:import('../shared/flows.ts').Link}
  | {type:'call',org:string,inquiry?:string,topic?:string,task?:string,asWritten?:boolean}
  | {type:'review',call:CallData,task?:string}
  | {type:'change',inquiry:string,prev?:string,justHeard?:boolean}
  | {type:'task',id:string,report?:boolean,sample?:number}
  | {type:'newTask',fields:ActionDraft,edit?:string}
  | {type:'evidence',id:string}
  | {type:'calculation',proof:import('./model/Claims.tsx').Citation}
  | {type:'write',org?:string,sid?:string,metric?:Metric,edit?:string,task?:string,draft?:Draft}
  | {type:'ask',initial?:string,inquiry?:string,sid?:string,auto?:boolean}
  | {type:'decision',inquiry:string}
  | {type:'settings'|'search'|'books'|'createBook'}
  | {type:'interview',id:string}
  | {type:'plan',sid:string,stage?:import('../shared/field.ts').Stage,method?:boolean}
  | {type:'org',sid:string,id?:string}
  | {type:'sector',sid?:string}
  | {type:'import',sid:string,org?:string}
  | {type:'brief',inquiry?:string}
  | {type:'handoff',sid:string,inquiry?:string}
  | {type:'relay',sid:string,inquiry?:string,received?:string,fresh?:boolean}
  | {type:'orders',sid:string,inquiry?:string}
  | {type:'thread',sid:string,inquiry?:string}
  | {type:'history',sid?:string,inquiry?:string,org?:string}
export type Desk={
  boot:Boot,b:Book,route:Route,panel?:Panel,busy:boolean,
  go:(view:View,id?:string,part?:string,focus?:string)=>void,
  show:(panel:Panel,replace?:boolean)=>void,back:()=>void,clear:()=>void,
  toast:(message:string,error?:boolean)=>void,save:(command:Command)=>Promise<Book|undefined>,
  swap:(book:string)=>Promise<void>,create:(c:NewBook)=>Promise<void>,update:(boot:Boot)=>void,
}
export const Context=createContext<Desk>(null!)
export const useDesk=()=>useContext(Context)
export const activeBook='mz-current'
export class RequestError extends Error{
  status:number
  constructor(message:string,status:number){super(message);this.status=status}
}
export async function api<T>(path:string,body?:unknown,signal?:AbortSignal):Promise<T>{
  const response=await fetch('/api/'+path,{method:body?'POST':'GET',body:body?JSON.stringify(body):undefined,headers:body?{'Content-Type':'application/json'}:{},signal})
  const data=await response.json()
  if(!response.ok)throw new RequestError(data.error||'操作没有完成，请重试',response.status)
  return data
}
export function getRoute():Route{
  const [v,id,part,focus]=location.hash.slice(1).split('/')
  return {view:Object.hasOwn(tabs,v)?v as View:'today',id,part,focus}
}
export const sayError=(e:unknown)=>e instanceof RequestError?e.message:'连接本机服务失败，请检查梦泽是否仍在运行'
