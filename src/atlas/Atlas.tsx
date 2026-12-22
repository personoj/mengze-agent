import { useEffect,useMemo,useRef,useState } from 'react'
import type {PointerEvent} from 'react'
import { positions } from './post.ts'
import { Inspector,labelOf } from './Inspector.tsx'
import { channels,Channels } from './Channels.tsx'
import type { Lens } from './Channels.tsx'
import { Garden } from '../model/Garden.tsx'
import { materialSound } from '../sounds.tsx'
import { Database, Expand, Focus, MapPin, Minimize, Plus, RotateCcw, RotateCw, ZoomIn, ZoomOut } from 'lucide-react'
import { assess, diagnose } from '../../shared/analysis.ts'
import type { Assessment } from '../../shared/analysis.ts'
import { num, pct, mmdd,displayValue, label } from '../../shared/format.ts'
import type { Book,Fact,Organization } from '../../shared/types.ts'
import { useDesk } from '../store.tsx'
import { Button,CallButton,IconButton,Mark,Badge,Back,PageTitle } from '../ui.tsx'
import { Type,Vignette } from '../Type.tsx'
import { FactReplay } from '../Replay.tsx'
import { diagram, aspect, localFirms } from './plan.ts'
import type { Table } from './plan.ts'
import type { Anchor,Viewport } from './engine.ts'
import './atlas.css'
import './detail.css'

export function Atlas({a}:{a:Assessment}){
  const {b,go,show,route,panel}=useDesk()
  const [lens,chooseLens]=useState<Lens>(a.slow.length?'wait':'orders')
  const [page,setPage]=useState(()=>Math.max(0,Math.floor(localFirms(a).findIndex(o=>o.id===route.focus)/3)))
  const model=useMemo(()=>diagram(a,page),[a,page])
  const q=b.inquiries.find(q=>q.sid===a.s.id&&q.plan.intent!=='study')
  const [selected,choose]=useState(model.lots.find(l=>l.org&&l.id===route.focus)?.id??model.lots.find(l=>l.org)?.id)
  const org=model.lots.find(l=>l.id===selected)?.org??model.lots.find(l=>l.org)?.org
  const [expanded,expand]=useState(false)
  const [orbiting,setOrbit]=useState(false)
  const [floating,peek]=useState<string>()
  const handle=useRef<{x:number,y:number,start:number,fired:boolean}|undefined>(undefined)
  const [focus,zoom]=useState(false)
  const [ready,mark]=useState(false)
  const [fail,warn]=useState(false)
  const [projection,draw]=useState<Anchor[]>([])
  const canvas=useRef<HTMLCanvasElement>(null)
  const view=useRef<Viewport|undefined>(undefined)
  const stages=model.lots.filter(l=>l.org)
  const routes=channels(a,lens,model)
  const routeCount=routes.length
  const verdict=lens==='orders'?(a.load==null?'订单量待核':'覆盖 '+pct(a.load)+' · 约谈线 '+pct(a.rate)):
    a.purchase?.orders?.latest?'累计 '+a.purchase.orders.amount:a.purchase?.n?'首单 '+num(a.purchase.n)+' '+a.s.unit:a.result?'回单 '+a.result.outcome?.pass+' / '+a.result.outcome?.count+' 批通过':
    a.pilot?'试单进行中':routeCount?'有 '+routeCount+' 家在等'+a.s.process:'还要核实'+a.s.process+'周期'
  const attributes=stages.map(l=>l.org!.id)
  const maxPage=Math.ceil(a.local.filter(o=>o.id!==a.provider?.id).length/3)
  const fallback:Anchor[]=stages.map(l=>({id:l.id,x:50+l.x*.77,y:53+l.z*.84,tip:45+l.z*.84,foot:59+l.z*.84}))
  const anchors=fail?fallback:projection
  const arrows=routes.filter(r=>r.state==='estimate').length
  const labels=positions(anchors,undefined,id=>{
    const name=model.lots.find(l=>l.id===id)?.org?.name??''
    const text=labelOf(a,id,lens)
    return Math.min(7,name.length)+Math.min(8,[...text].reduce((p,v)=>p+(/[\u4e00-\u9fa5]/.test(v)?.96:.52),0))
  })
  const purpose=lens==='orders'?(arrows?'虚线含待核量':'拟招订单测算'):routes.some(r=>r.state==='purchase')?(a.purchase?.orders?.latest?'已核采购':'首单已核'):a.result?'本轮回单':a.pilot?'已安排试单':'拟匹配需求'
  useEffect(()=>{
    if(!expanded)return
    const close=(e:KeyboardEvent)=>{if(e.key==='Escape'&&!panel&&!e.defaultPrevented)expand(false)}
    window.addEventListener('keydown',close)
    document.body.classList.add('atlas-open')
    return()=>{window.removeEventListener('keydown',close);document.body.classList.remove('atlas-open')}
  },[expanded,panel])
  useEffect(()=>{
    const el=canvas.current!
    let stop=false
    mark(false);warn(false)
    const lost=(e:Event)=>{e.preventDefault();if(!stop){warn(true);mark(true)}}
    el.addEventListener('webglcontextlost',lost)
    async function open(){
      try{
        const {buildTable}=await import('./engine.ts')
        await document.fonts.ready
        if(stop)return
        view.current=buildTable(el,model,draw,()=>{if(!stop)mark(true)})
      }catch{if(!stop){warn(true);mark(true)}}
    }
    void open()
    return()=>{stop=true;el?.removeEventListener('webglcontextlost',lost);view.current?.dispose()}
  },[model])
  function select(id:string){
    if(id===a.lead?.id)chooseLens('orders')
    if(id===a.provider?.id)chooseLens('wait')
    choose(id);materialSound.cue('choose')
    if(focus)view.current?.locate(id)
  }
  function changeLens(next:Lens){
    if(lens===next)return
    const destination=next==='wait'?a.provider?.id:a.lead?.id
    if(destination&&(!org||[a.park?.id,a.lead?.id,a.provider?.id].includes(org.id)))select(destination)
    else materialSound.cue('sheet')
    chooseLens(next)
  }
  const walk=(i:number)=>select(attributes[(attributes.indexOf(org?.id??'')+i+attributes.length)%attributes.length])
  function reset(){zoom(false);setOrbit(false);view.current?.home()}
  function targetAt(e:PointerEvent<HTMLDivElement>){
    const rect=e.currentTarget.getBoundingClientRect()
    const x=(e.clientX-rect.left)/rect.width*100,y=(e.clientY-rect.top)/rect.height*100
    let best=1.25,result=''
    for(const pt of anchors){
      const v=Math.hypot((x-pt.x)/10,(y-(pt.foot+pt.tip)*.5)/(Math.max(10,pt.foot-pt.tip)*.51))
      if(v<best){best=v;result=pt.id}
    }
    return result
  }
  function begin(e:PointerEvent<HTMLDivElement>){
    if(e.button!==0||!e.isPrimary)return
    e.currentTarget.setPointerCapture(e.pointerId)
    handle.current={x:e.clientX,y:e.clientY,start:e.clientX,fired:false}
  }
  function move(e:PointerEvent<HTMLDivElement>){
    const v=handle.current
    if(!v||!e.currentTarget.hasPointerCapture(e.pointerId)){if(!focus)peek(targetAt(e));return}
    if(fail)return
    if(!v.fired&&Math.max(Math.abs(e.clientX-v.start),Math.abs(e.clientY-v.y))<5)return
    if(!v.fired){setOrbit(true);peek(undefined)}
    v.fired=true
    view.current?.nudge((v.x-e.clientX)*.0048,(v.y-e.clientY)*.004)
    v.x=e.clientX;v.y=e.clientY
  }
  function finish(e:PointerEvent<HTMLDivElement>,cancel=false){
    const v=handle.current
    if(!v)return
    if(e.currentTarget.hasPointerCapture(e.pointerId))e.currentTarget.releasePointerCapture(e.pointerId)
    handle.current=undefined
    if(v.fired){setOrbit(false);view.current?.nudge(0,0,true);return}
    if(cancel||focus)return
    const id=targetAt(e)
    if(id)select(id)
  }
  function magnify(){
    if(focus)return reset()
    if(org){zoom(true);view.current?.locate(org.id)}
  }
  return <div className={'page wrap atlas-page enter '+(expanded?'atlas-zoom':'')}>
    <div className="atlas-title">
      <h1><Type>产业联系</Type></h1>
      <div className="atlas-tabs scrollable">{b.sectors.map(s=><button key={s.id} className={s.id===a.s.id?'on':''} onClick={()=>go('files',s.id,'atlas')}><Type>{s.name}</Type></button>)}</div>
      <Button className="push" kind="border" size="sm" onClick={()=>go('files')}><Database size={16}/>档案目录</Button>
    </div>
    <div className="paper atlas-body">
      <div className={'atlas-view '+(ready?'built':'')+(fail?' failed':'')+(focus?' detail':'')}>
        <div className={'atlas-frame '+(orbiting?'orbiting':'')}>
          <canvas ref={canvas} aria-label={b.area+' · '+a.s.name+'产业联系示意'}/>
          {!ready&&<div className="atlas-loading"><Mark size={42}/><span>{b.area} · {a.s.name}</span></div>}
          {fail&&<div className="fallback-parks">{anchors.map(pt=><div key={pt.id} style={{left:pt.x+'%',top:pt.y+'%'}}><Garden sector={a.s} working={pt.id===a.provider?.id}/></div>)}</div>}
          <div className={'atlas-area '+(floating?'over':'')} onPointerDown={begin} onPointerMove={move} onPointerUp={e=>finish(e)} onPointerLeave={()=>peek(undefined)} onPointerCancel={e=>finish(e,true)}/>
          {ready&&!focus&&!orbiting&&<Channels key={lens} anchors={anchors} routes={routes} selected={floating||org?.id} lens={lens}/>}
          {!focus&&!!anchors.length&&<svg className="plate-bearings" viewBox={'0 0 '+(anchors[0].w??960)+' '+(anchors[0].h??550)} preserveAspectRatio="none" aria-hidden>
            {[...labels].map(([id,p])=><path key={id} d={p.stem} strokeLinecap="round" stroke={org?.id===id?'#09544a':'#294b3f'} strokeWidth={org?.id===id?2:1.14}/>)}
          </svg>}
          <div className="atlas-nodes">
            {anchors.filter(pt=>!focus&&pt.x>2&&pt.x<98&&pt.tip<98).map(pt=>{
              const l=model.lots.find(l=>l.id===pt.id)!
              if(!l?.org)return null
              const flag=labelOf(a,l.id,lens)
              const pin=labels.get(pt.id)!
              return <button key={pt.id} onClick={()=>select(pt.id)} style={{left:pin.left+'%',top:pin.top+'%','--foot':Math.min(71,pt.foot+2)+'%'} as React.CSSProperties} onPointerEnter={()=>peek(pt.id)} onPointerLeave={()=>peek(undefined)} className={'atlas-tag '+(org?.id===l.id?'selected':'')+(floating===l.id?' hovering':'')+(pt.y>60?' south':'')+' tag-'+l.kind}>
                <b><Type>{l.org.name}</Type></b><span><Type>{flag}</Type></span>
              </button>
            })}
          </div>
          {ready&&!fail&&<div className="atlas-gestures">
            <IconButton label={focus?'返回全景':'放大所选企业'} onClick={magnify}>{focus?<ZoomOut size={18}/>:<ZoomIn size={18}/>}</IconButton>
            <IconButton label="向左转" onClick={()=>view.current?.rotate(-.26)}><RotateCcw size={17}/></IconButton>
            <IconButton label="向右转" onClick={()=>view.current?.rotate(.26)}><RotateCw size={17}/></IconButton>
            <IconButton label="复位全景" onClick={reset}><Focus size={17}/></IconButton>
            <IconButton label={expanded?'退出大图':'放大画面'} onClick={()=>expand(!expanded)}>{expanded?<Minimize size={16}/>:<Expand size={16}/>}</IconButton>
          </div>}
          <div className="atlas-region"><MapPin size={13}/><Type>{b.area} · 关系示意</Type></div>
        </div>
        <div className="atlas-caption"><div className="atlas-caption-area"><MapPin size={15}/><Type>{b.area} · 关系示意</Type></div>
          <div><i/><Type>{purpose}</Type></div>
          <b><Type>{verdict}</Type></b>
          {maxPage>1&&<button onClick={()=>{reset();setPage((page+1)%maxPage)}}>下一组企业</button>}
          {maxPage<=1&&<button onClick={()=>go('insight',a.s.id,q?.id)}><Type>{a.impact?'查看复盘':a.pilot?'跟进试单':a.bottleneck?'研判共同需求':'产业观察'}</Type></button>}
        </div>
      </div>
      <aside className="atlas-file">
        <div className="atlas-mode"><button className={lens==='wait'?'on':''} onClick={()=>changeLens('wait')}><Type>本地配套</Type></button><button className={lens==='orders'?'on':''} onClick={()=>changeLens('orders')}><Type>招商订单</Type></button></div>
        {org&&<Inspector a={a} o={org} lens={lens} previous={()=>walk(-1)} next={()=>walk(1)} routes={routes}/>}
        {!org&&<Button onClick={()=>show({type:'org',sid:a.s.id})}>增加企业</Button>}
      </aside>
    </div>
    <section className="atlas-register">
      <div className="section-title"><h2><Type>本产业档案</Type></h2><button onClick={()=>show({type:'org',sid:a.s.id})}><Plus size={15}/>新增主体</button></div>
      <div className="atlas-records">{a.orgs.map(o=>{
        const g=a.gaps.filter(g=>g.org.id===o.id),facts=a.facts.filter(f=>f.org===o.id)
        return <button className="paper" key={o.id} onClick={()=>go('files',o.id)}><span><Type>{o.name}</Type></span><small>{o.kind} · {facts.length} 条</small>{g.length>0?<Badge tone="gold">{g[0].type}</Badge>:null}</button>
      })}</div>
    </section>
  </div>
}
