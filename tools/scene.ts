import type { APIRequestContext } from 'playwright'
import type { Book, Boot } from '../shared/types.ts'
import { id,today } from '../shared/format.ts'
import { makeDraft } from '../shared/extract.ts'
import { assess } from '../shared/analysis.ts'
import { taskDraft,purchaseDraft } from '../src/plans.ts'
import { replies } from '../shared/story.ts'

export async function scene(req:APIRequestContext,mode:string,base:string,name='构图检验'){
  const r=await req.post(base+'/api/new',{data:{name,demo:true,area:'云梦县',owner:'林知衡'}})
  let b=(await r.json() as Boot).book
  if(['after','trial','delay','cost','partial','miss','order','repeat'].includes(mode)){
    const data=([['open',600,0],['bound',1800,0],['lead',21,1],['goal',7,1]] as const).map(([m,n,i])=>makeDraft(b,'hechuan',m,{metric:m,value:n,quote:replies[i]},true))
    const call={org:'hechuan',inquiry:'pack-case',duration:25,lines:replies.slice(0,2).map((text,i)=>({id:id(),speaker:'company',kind:'recorded',clip:'say'+i,text,offset:i*10}))}
    const c=await req.post(base+'/api/change',{data:{book:b.id,rev:b.rev,command:{type:'record',items:data,call}}})
    b=(await c.json() as Boot).book
  }
  if(['trial','delay','cost','partial','miss','order','repeat'].includes(mode)){
    const commit=async(command:unknown)=>{
      const c=await req.post(base+'/api/change',{data:{book:b.id,rev:b.rev,command}})
      if(!c.ok())throw new Error((await c.json()).error)
      b=(await c.json() as Boot).book
    }
    const s=assess(b,'pack'),q=b.inquiries.find(q=>q.id==='pack-case')
    const participants=s.slow.map(r=>r.org.id).slice(0,mode==='partial'?2:3)
    await commit({...taskDraft(b,s,'pilot',q),participants})
    const deliveries=participants.map((org,i)=>({org,days:(mode==='delay'?[9,11,13]:mode==='miss'?[3,4,8]:[6,5,7])[i],passed:!(mode==='delay'&&i===2),note:mode==='delay'&&i===2?'样袋封口返工，本批未通过。':'收到样品，验收通过。'}))
    await commit({type:'finish',action:b.actions.at(-1)!.id,result:{summary:'逐批核验交期和打样质量',deliveries,cost:mode==='cost'?2.7:2.1}})
    if(mode==='repeat'){
      const stat=()=>assess(b,'pack')
      await commit(purchaseDraft(b,stat(),q))
      const item=makeDraft(b,'hechuan','landed',{metric:'landed',value:60,quote:'演练采购单复核首笔采购'})
      await commit({type:'record',task:b.actions.at(-1)!.id,items:[{...item,source:'MZ-061',origin:'项目记录',trust:'verified',days:0}]})
      await commit(purchaseDraft(b,stat(),q))
      await commit({type:'finish',action:b.actions.at(-1)!.id,result:{summary:'复购凭证与大货签收',transaction:{day:today(),quantity:90,source:'MZ-062',note:'同一供方旺季按约交付',agreed:10,received:9,peak:true}}})
    }
  }
  return b
}
