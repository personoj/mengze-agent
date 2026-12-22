import {meetingRequest,reportsQuantity} from '../../shared/hearing.ts'
import {carry} from './carry.ts'
import { direct,pivot,type Pivot,type Request } from '../../shared/dispatch.ts'
import type {Desk} from '../store.tsx'
import type {Inquiry} from '../../shared/types.ts'
import {onFile} from '../../shared/flows.ts'
import {materialSound} from '../sounds.tsx'

export function invoke(d:Desk,p:Pivot,r:Request,replace=false){
 const {go,b,show}=d
 const inquiry=p.q.id
 if(r.kind==='origin'){go('insight');return}
 if(r.kind==='detail'){go('cases',p.q.id,'base','assignment');return}
 if(r.kind==='flow'){go('flow',p.q.sid,p.q.id,onFile(b,p.q.sid,p.q)?.link.id??'people');return}
 if(r.kind==='call'){
   show(b.demo?{type:'call',inquiry,org:p.row.org.id,topic:p.anchor?.question}:{type:'write',org:p.row.org.id,metric:'open'},replace)
   return
 }
 if(r.kind==='pause'||r.kind==='resume'){
   if(!p.active)return
   show({type:'hold',inquiry},replace)
   return
 }
 materialSound.cue('sheet')
 const amount=r.kind==='test'?r.value:undefined
 show({type:'pivot',inquiry,amount,mode:r.kind==='why'?'why':'measure',hint:r.kind==='clarify'?r.reason:''},replace)
}
const keptMinute=new Map<string,string>()
export function takeMinute(key:string){const text=keptMinute.get(key)??'';keptMinute.delete(key);return text}
export async function entrust(d:Desk,q:Inquiry,text?:string,note?:string){
 if(d.busy)return
 const question=text?.trim().slice(0,450)
 const view=note!=null?'minute':'conversation'
 if(note!=null){keptMinute.clear();keptMinute.set(d.b.id+'/'+q.id,note)}
 const existing=d.b.assignments?.findLast(t=>t.inquiry===q.id&&t.target===d.b.targets?.at(-1)?.id)
 if(!question&&existing&&existing.version===q.versions.at(-1)?.id){
  d.go('cases',existing.inquiry,'base',view)
  return
 }
 const updated=await d.save({type:'issue',sid:q.sid,question})
 const t=updated?.assignments?.at(-1)
 if(!t)return
 materialSound.cue('stamp')
 carry('assign',()=>d.go('cases',t.inquiry,'base',view))
}
export function intercept(d:Desk,q:Inquiry|undefined,text:string){
 const own=meetingRequest(d.b,text)
 if(d.route.view==='today'&&q&&pivot(d.b,q,true)&&/找外地伙伴|去哪找|去哪里找|外地.{0,7}(?:合作|对接|伙伴)|(?:调|改|优先|侧重|换|如果|假如).{0,12}(?:投产|本地配套|关键工艺)|那技术流|技术流|人口流|资本流|流空间|为什么是.*吨|假设.*吨|试算/.test(text)&&!d.b.sectors.some(s=>s.id!==q.sid&&text.includes(s.name))){
    void entrust(d,q,text);return true
 }
 if(!own&&d.route.view==='today'&&/包装|这条资料|本期|本地配套|先抓这个|这件事|为什么.*优先|核一下资料/.test(text)&&/更新|核一下|核对|这条资料|优先|规划|先抓|为什么.*本期|产业发展|帮我查|证实|去哪找|去哪里找/.test(text)){
   const candidate=/包装/.test(text)?d.b.inquiries.find(v=>v.sid==='pack'&&v.id.endsWith('-case')):q
   if(candidate&&pivot(d.b,candidate,true)){void entrust(d,candidate,text);return true}
 }
 if(own&&d.route.view==='today'){
   void entrust(d,own,text);return true
 }
 const p=pivot(d.b,q)
 if(!p)return false
 const request=direct(d.b,p,text)
 if(q&&d.route.view==='today'&&(reportsQuantity(text,p)||/我有.*纪要|新纪要|补充纪要|别打|先不打|新材料|有记录|经理说|纪要写/.test(text))&&!/假设|试算|先按|暂按|为什么|怎么查/.test(text)&&!d.b.sectors.some(s=>s.id!==q.sid&&text.includes(s.name))){
   void entrust(d,q,undefined,/\d|[十百千万]|打样.{0,6}天/.test(text)?text:'')
   return true
 }
 if(!request)return false
 invoke(d,p,request)
 return true
}
export function refersTo(d:Desk,q:Inquiry,text:string){
 if(!text)return false
 const b=d.b
 if(b.sectors.some(s=>s.id!==q.sid&&text.includes(s.name))||b.orgs.some(o=>o.sid!==q.sid&&text.includes(o.name)))return false
 if(/全县|各产业|产业排序|哪条产业|哪个产业|研究分型|县域|对比|共生型/.test(text))return false
 if(b.orgs.some(o=>o.sid===q.sid&&text.includes(o.name.slice(0,2))))return true
 return /这条|这场|这次|刚才|上一条|这笔|这个|这家|原来|为什么|接着|约谈|转单|外协|打样|多少吨|门槛|上次/.test(text)
}
