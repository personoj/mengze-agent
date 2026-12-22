import '@fontsource-variable/noto-sans-sc'
import '@fontsource-variable/noto-serif-sc'
import './shell.css'
import './home.css'
import './chat.css'
import './tools.css'
import './edition.css'
import './surfaces.css'
import { Library } from './Library.tsx'
import { useState, useEffect, Component, Suspense, lazy } from 'react'
import type { ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { X } from 'lucide-react'
import { Desk, DeskContext, useDesk } from './desk.ts'
import { openLibrary } from './local.ts'
import { Sidebar, Home } from './Workspace.tsx'
import { Mark } from './Identity.tsx'
import { Chat } from './Chat.tsx'
import { Resource } from './Panel.tsx'

const Interview=lazy(()=>import('./Interview.tsx'))
function Root(){
 const [desk,s]=useDesk()
 const compact=s.collapse||!!s.tool
 useEffect(()=>{
   const title=s.view==='home'?'工作台':s.view==='archive'?'地方档案':s.view==='flow'?'流空间':s.view==='park'?'产业园区':s.seat
   document.title='梦泽 · '+title+' · '+s.boot.book.area
 },[s.view,s.seat])
 return <div className={'mz-root'+(compact?' fold':'')}>
    <Sidebar compact={compact}/>
    <main className="mz-content">
      {(s.view==='home'||s.approach)&&<div className={'mz-landing '+(s.approach??'')} aria-hidden={!!s.approach} inert={!!s.approach}
        onAnimationEnd={e=>{if(e.animationName==='mz-harbor-arrives')desk.set({approach:undefined})}}><Home/></div>}
      {s.view==='home'?null:s.view==='chat'?<Chat/>:<Resource key={s.view} view={s.view}/>}
    </main>
    {s.catalog&&<Library initial={s.catalog}/>}
    {s.notice&&<div className="mz-toast" role="status">{s.notice}<button onClick={()=>desk.set({notice:undefined})}><X size={16}/></button></div>}
    {s.call&&<Suspense fallback={null}><Interview call={s.call}/></Suspense>}
 </div>
}
class Boundary extends Component<{children:ReactNode},{error:boolean}>{
 state={error:false}
 static getDerivedStateFromError(){return {error:true}}
 render(){
   if(this.state.error)return <Failure/>
   return this.props.children
 }
}
function Failure(){return <div className="mz-splash"><Mark size={54}/><h1>梦泽</h1><p>未能打开工作空间，请确认本机服务和浏览器存储可用。</p><button onClick={()=>location.reload()}>重新载入</button></div>}
function App(){
 const [desk,setDesk]=useState<Desk>(),[error,fail]=useState(false)
 useEffect(()=>{
   void (async()=>{
     const response=await fetch('/api/state')
     if(!response.ok)throw Error('not ready')
     const boot=await response.json()
     const lib=await openLibrary(boot)
     setDesk(new Desk(boot,lib))
   })().catch(()=>fail(true))
 },[])
 if(error)return <Failure/>
 if(!desk)return <div className="mz-splash"><Mark size={56}/><h1>梦泽</h1></div>
 return <DeskContext.Provider value={desk}><Root/></DeskContext.Provider>
}
createRoot(document.getElementById('root')!).render(<Boundary><App/></Boundary>)

