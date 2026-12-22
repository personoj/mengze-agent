import {lazy,Suspense} from 'react'
import {IssueSlip} from './strategy/Briefing.tsx'
import {FocusDesk} from './strategy/FocusDesk.tsx'
import {Literature,AddPaper} from './strategy/Literature.tsx'
import { FlowInfo } from './flow/FlowInfo.tsx'
const RiverMap=lazy(()=>import('./flow/RiverMap.tsx'))
import { Calculation } from './model/Claims.tsx'
import { Passage } from './model/Passage.tsx'
import { Relay } from './memory/Relay.tsx'
import { Thread } from './memory/Thread.tsx'
import { useDesk } from './store.tsx'
import type { Panel } from './store.tsx'
import { Journal, SearchPanel, Brief, HistoryPanel } from './Journal.tsx'
import { SectorForm, Settings, OrgForm, Books, CreateBook } from './Settings.tsx'
import { Files, Evidence } from './Files.tsx'
import { Write, ImportNotes } from './Write.tsx'
import { Cases, Decide } from './Cases.tsx'
import { Consult } from './Consult.tsx'
import { Ledger } from './freight/Ledger.tsx'
import { PressRoom } from './press/PrintRoom.tsx'
import { assess } from '../shared/analysis.ts'
import { Tasks, TaskForm, TaskPanel } from './Tasks.tsx'
import { Insight, Method } from './Insight.tsx'
import { Change } from './Change.tsx'
import { Call, Review, InterviewPanel } from './Call.tsx'
import { DecisionPaper } from './work/DecisionPaper.tsx'
import { Home } from './Home.tsx'
export function Page(){const {route}=useDesk()
  if(route.view==='flow')return <Suspense fallback={<div style={{minHeight:'92vh',background:'#092c31'}}/>}><RiverMap/></Suspense>
  if(route.view==='journal')return <Journal/>
  if(route.view==='files')return <Files/>
  if(route.view==='cases')return <Cases/>
  if(route.view==='tasks')return <Tasks/>
  if(route.view==='insight')return route.id?<Insight/>:<FocusDesk/>
  return <Home/>}
export function Overlay({panel}:{panel:Panel}){
  const {b}=useDesk()
  if(panel.type==='newTask'&&!panel.edit&&panel.fields.kind==='pilot'){
    const a=assess(b,panel.fields.sid)
    if(a.s.name==='食品包装'&&a.slow.length&&a.slow.length<=4&&a.batchHours.n&&a.slots.n&&a.maxBatches)return <PressRoom fields={panel.fields}/>
  }
  if(panel.type==='pivot'||panel.type==='hold')return <DecisionPaper panel={panel}/>
  if(panel.type==='issueSlip')return <IssueSlip inquiry={panel.inquiry}/>
  if(panel.type==='literature')return <Literature key={panel.id} id={panel.id}/>
  if(panel.type==='addPaper')return <AddPaper/>
  if(panel.type==='flowInfo')return <FlowInfo link={panel.link}/>
  if(panel.type==='calculation')return <Calculation proof={panel.proof}/>
  if(panel.type==='history')return <HistoryPanel sid={panel.sid} inquiry={panel.inquiry} org={panel.org}/>
  if(panel.type==='search')return <SearchPanel/>
  if(panel.type==='orders')return <Ledger sid={panel.sid} inquiry={panel.inquiry}/>
  if(panel.type==='relay')return <Relay sid={panel.sid} inquiry={panel.inquiry} received={panel.received} fresh={panel.fresh}/>
  if(panel.type==='handoff')return <Passage sid={panel.sid} inquiry={panel.inquiry}/>
  if(panel.type==='thread')return <Thread sid={panel.sid} inquiry={panel.inquiry} dialog/>
  if(panel.type==='brief')return <Brief inquiry={panel.inquiry}/>
  if(panel.type==='books')return <Books/>
  if(panel.type==='createBook')return <CreateBook/>
  if(panel.type==='settings')return <Settings/>
  if(panel.type==='sector')return <SectorForm sid={panel.sid}/>
  if(panel.type==='org')return <OrgForm sid={panel.sid} oid={panel.id}/>
  if(panel.type==='evidence')return <Evidence id={panel.id}/>
  if(panel.type==='write')return <Write p={panel}/>
  if(panel.type==='import')return <ImportNotes p={panel}/>
  if(panel.type==='ask')return <Consult p={panel}/>
  if(panel.type==='decision')return <Decide inquiry={panel.inquiry}/>
  if(panel.type==='task')return <TaskPanel id={panel.id} report={panel.report} sample={panel.sample}/>
  if(panel.type==='newTask')return <TaskForm fields={panel.fields} edit={panel.edit}/>
  if(panel.type==='plan')return <Method sid={panel.sid} stageAt={panel.stage} method={panel.method}/>
  if(panel.type==='change')return <Change inquiry={panel.inquiry} prev={panel.prev} justHeard={panel.justHeard}/>
  if(panel.type==='call')return <Call p={panel}/>
  if(panel.type==='review')return <Review call={panel.call} task={panel.task}/>
  if(panel.type==='interview')return <InterviewPanel interview={panel.id}/>
  return null}
