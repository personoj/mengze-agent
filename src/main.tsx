import '@fontsource-variable/noto-serif-sc'
import '@fontsource-variable/noto-sans-sc'
import './base.css'
import './home.css'
import { Type } from './Type.tsx'
import { Activity, Component, useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { Check, ChevronDown, CircleAlert, History, LoaderCircle, MapPin, Search, X } from 'lucide-react'
import type { Book, Boot } from '../shared/types.ts'
import type { Command, NewBook } from '../shared/schema.ts'
import { Context, RequestError, activeBook, api, getRoute, sayError, tabs, useDesk } from './store.tsx'
import type { Panel, View } from './store.tsx'
import { Button, IconButton, Mark } from './ui.tsx'
import { Home } from './Home.tsx'
import { Page, Overlay } from './routes.tsx'
import './desktop.css'

const nav:View[]=['today','insight','cases','flow','files']
function Header(){
  const {b,go,show,route}=useDesk()
  const active=route.view==='tasks'?'today':route.view==='journal'?'files':route.view
  return <header className="app-header">
    <div className="wrap header-row">
      <div className="identity">
        <button className="brand" aria-label="梦泽，返回今日" onClick={()=>go('today')}><Mark size={40}/><Type>梦泽</Type></button>
        <span className="divider"/>
        <button className="switcher" onClick={()=>show({type:'books'})} title={b.name}>
          <MapPin size={17}/><b><Type>{b.area}</Type></b><ChevronDown size={15}/>
        </button>

      </div>
      <nav aria-label="主要功能">
        {nav.map(n=><a key={n} href={'#'+n} aria-current={active===n?'page':undefined} onClick={e=>{if(e.metaKey||e.ctrlKey)return;e.preventDefault();go(n)}}><Type>{tabs[n]}</Type></a>)}
      </nav>
      <div className="utilities">
        <IconButton label="全局搜索  Ctrl K" onClick={()=>show({type:'search'})}><Search size={20}/></IconButton>
        <IconButton label="交接记录" className="history-icon" onClick={()=>go('journal')}><History size={20}/></IconButton>
        <button className="avatar" aria-label="工作设置" title={b.owner+' · 工作设置'} onClick={()=>show({type:'settings'})}><Type>{b.owner.slice(0,1)}</Type></button>
      </div>
    </div>
  </header>
}

class Boundary extends Component<{children:ReactNode},{caught:boolean}>{
  state={caught:false}
  static getDerivedStateFromError(){return {caught:true}}
  render(){
    return this.state.caught?<div className="splash"><Mark size={45}/><h2>这页没有正常打开</h2><Button onClick={()=>{location.hash='today';location.reload()}}>重新载入</Button></div>:this.props.children
  }
}
function Popup({panel,top}:{panel:Panel,top:boolean}){
  const {back,busy,go}=useDesk()
  const ref=useRef<HTMLDivElement>(null)
  const side=['task','evidence','calculation','history','interview'].includes(panel.type)
  const begun=useRef(false)
  useEffect(()=>{
    const previous=document.activeElement as HTMLElement|null
    const dialog=ref.current!
    document.body.classList.add('popup-open')
    const t=requestAnimationFrame(()=>{
      if(!dialog.contains(document.activeElement))dialog.focus({preventScroll:true})
    })
    const trap=(e:KeyboardEvent)=>{
      if(e.key!=='Tab')return
      const list=[...dialog.querySelectorAll<HTMLElement>('button:not([disabled]),a[href],input,textarea,select,[tabindex="0"]')].filter(x=>x.offsetParent!==null)
      if(!list.length)return
      const last=list[list.length-1]
      if(e.shiftKey&&(document.activeElement===list[0]||document.activeElement===dialog)){e.preventDefault();last.focus()}
      if(!e.shiftKey&&document.activeElement===last){e.preventDefault();list[0].focus()}
    }
    dialog.addEventListener('keydown',trap)
    return()=>{document.body.classList.remove('popup-open');dialog.removeEventListener('keydown',trap);cancelAnimationFrame(t);previous?.focus({preventScroll:true})}
  },[])
  return <div className={'veil '+(side?'side':'')+' '+panel.type} tabIndex={-1} ref={ref} role={top?'dialog':undefined} inert={!top} aria-modal={top} aria-label="梦泽工作窗口"
    onMouseDown={e=>{begun.current=e.target===e.currentTarget}} onClick={e=>{if(begun.current&&e.target===e.currentTarget&&!busy&&!['call','review','write','newTask','import','ask'].includes(panel.type)){if(panel.type==='relay'&&panel.fresh)go('today');else back()}}}>
    <Overlay panel={panel}/>
  </div>
}
function App(){
  const [boot,setBoot]=useState<Boot>()
  const [err,setErr]=useState('')
  const [route,setRoute]=useState(getRoute)
  const [stack,setStack]=useState<Panel[]>([])
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState<{text:string,error:boolean}>()
  const timer=useRef<number>(0)
  const b=boot?.book
  const pending=useRef(false)
  const panel=stack.at(-1)
  const toast=useCallback((text:string,error=false)=>{
    setMessage({text,error});clearTimeout(timer.current)
    timer.current=window.setTimeout(()=>setMessage(undefined),error?6000:2800)
  },[])
  const update=useCallback((data:Boot)=>{setBoot(data);localStorage.setItem(activeBook,data.book.id)},[])
  const clear=useCallback(()=>setStack([]),[])
  const back=useCallback(()=>setStack(prev=>prev.slice(0,-1)),[])
  const show=useCallback((p:Panel,replace=false)=>setStack(prev=>[...(replace?prev.slice(0,-1):prev),p]),[])
  const go=useCallback((view:View,id?:string,part?:string,focus?:string)=>{
    const hash='#'+view+(id||part?'/'+(id||''):'')+(part?'/'+part:'')+(focus?'/'+focus:'')
    if(location.hash!==hash)history.pushState(null,'',hash)
    setRoute({view,id,part,focus});clear();window.scrollTo(0,0)
  },[clear])
  const load=useCallback(async()=>{
    try{
      setErr('')
      const key=localStorage.getItem(activeBook)
      const data=await api<Boot>('state'+(key?'?book='+encodeURIComponent(key):'')).catch(e=>{
        if(key&&e instanceof RequestError&&e.status===404)return api<Boot>('state')
        throw e
      })
      update(data)
    }catch(e){setErr(sayError(e))}
  },[update])
  useEffect(()=>{
    void load()
    const handle=()=>{setRoute(getRoute());clear();window.scrollTo(0,0)}
    window.addEventListener('hashchange',handle)
    return()=>window.removeEventListener('hashchange',handle)
  },[load,clear])
  useEffect(()=>{
    document.title='梦泽 · '+tabs[route.view]+(b?' · '+b.area:'')
  },[route,b?.area])
  useEffect(()=>{
    const keys=(e:KeyboardEvent)=>{
      if(e.key==='Escape'&&!busy&&panel?.type!=='call'&&panel?.type!=='review'&&!e.defaultPrevented){if(panel?.type==='relay'&&panel.fresh)go('today');else back()}
      if(!panel&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();show({type:'search'})}
    }
    document.addEventListener('keydown',keys)
    return()=>document.removeEventListener('keydown',keys)
  },[panel,back,busy,show])
  useEffect(()=>{
    if(!b||panel||busy)return
    const fresh=async()=>{
      if(document.hidden||document.querySelector('[role=dialog]')||pending.current)return
      try{
        const data=await api<Boot>('state?book='+b.id)
        setBoot(old=>old?.book.id===b.id&&old.book.rev<data.book.rev&&!pending.current&&!document.querySelector('[role=dialog]')?data:old)
      }catch{/* keep current view available */}
    }
    const tick=window.setInterval(fresh,60000)
    window.addEventListener('focus',fresh)
    return()=>{clearInterval(tick);window.removeEventListener('focus',fresh)}
  },[b,panel,busy])
  async function run(path:string,body?:unknown){
    if(pending.current)return
    setBusy(true);pending.current=true
    try{
      const data=await api<Boot>(path,body)
      update(data);return data.book
    }catch(e){toast(sayError(e),true)}finally{setBusy(false);pending.current=false}
  }
  async function save(command:Command){return run('change',{book:b?.id,rev:b?.rev,command})}
  async function swap(book:string){if(await run('state?book='+book)){go('today');toast('已切换地区档案')}}
  async function create(c:NewBook){if(await run('new',c)){go('today');toast('已打开独立档案')}}
  if(!boot||!b)return <div className="splash"><Mark size={50}/><h2>梦泽</h2>{err?<><p>{err}</p><Button onClick={load}>重试</Button></>:<LoaderCircle size={20} className="spin"/>}</div>
  return <Context.Provider value={{boot,b,route,panel,busy,go,show,back,clear,toast,save,create,swap,update}}>
    <div className={'app view-'+route.view} inert={!!panel}>
      <Header/>
      <main key={b.id+route.view+(route.view==='files'?'':(route.id||'')+(route.part||''))}>{route.view==='today'?<Home/>:<Page/>}</main>
    </div>
    {stack.map((entry,i)=>{
      const top=i===stack.length-1
      return <Activity key={i+'-'+entry.type} mode={top?'visible':'hidden'}><Popup panel={entry} top={top}/></Activity>
    })}
    {message&&<div className={'toast '+(message.error?'error':'')} role="status">{message.error?<CircleAlert size={17}/>:<Check size={17}/>}{message.text}<IconButton label="收起消息" onClick={()=>setMessage(undefined)}><X size={14}/></IconButton></div>}
  </Context.Provider>
}
createRoot(document.getElementById('root')!).render(<Boundary><App/></Boundary>)
