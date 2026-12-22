import {useLayoutEffect,useRef,useState} from 'react'
import {reading,routeLine,type Link} from '../../shared/flows.ts'
import {Type} from '../Type.tsx'
import {arrange,clamp,lanesFor,atZoom,framePair,move,overview,pointsFor,project,merc,latitude,scale,routePosition,type Aim,type Camera,type Frame,type Lane,type Label,type Cartography} from './projection.ts'
import {prepare,ground,plate,animate,stems} from './brush.ts'

export type Lens={type:'zoom'|'wide'|'focus'|'reset',factor?:number,link?:Link}
type Props={comparePoint?:{name:string,xy:[number,number],known:boolean,id:string},renderKey?:string,settled?:(key:string)=>void,aim:Aim,choose:(r:Link,focus:boolean)=>void,peek?:string,halt:boolean,aimAt?:Lens,expanded:boolean,county:()=>void,paired?:Link}
type Sketch={canvas:HTMLCanvasElement,context:CanvasRenderingContext2D}

function brush(el:HTMLCanvasElement){
 return {canvas:el,context:el.getContext('2d',{alpha:true})!}
}
function resize(item:Sketch,f:Frame){
 item.canvas.width=Math.round(f.w*f.dpr);item.canvas.height=Math.round(f.h*f.dpr)
 item.context.setTransform(f.dpr,0,0,f.dpr,0,0)
}
function nearRoute(x:number,y:number,lanes:Lane[]){
 let dist=11,chosen:Link|undefined
 for(const l of lanes){
   if(x<Math.min(l.sx,l.tx)-Math.abs(l.flex)-10||x>Math.max(l.sx,l.tx)+Math.abs(l.flex)+10||y<Math.min(l.sy,l.ty)-Math.abs(l.loft)-10||y>Math.max(l.sy,l.ty)+10)continue
   let ax=l.sx,ay=l.sy
   const steps=Math.round(clamp(l.span/28,9,75))
   for(let i=1;i<=steps;i++){
     const [bx,by]=routePosition(l,i/steps)
     const dx=bx-ax,dy=by-ay
     const f=clamp(((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy||1))
     const d=Math.hypot(x-ax-f*dx,y-ay-f*dy)
     if(d<dist){dist=d;chosen=l.row}
     ax=bx;ay=by
   }
 }
 return chosen
}
export function FlowScene(props:Props){
 const holder=useRef<HTMLDivElement>(null)
 const [labels,setLabels]=useState<Label[]>([])
 const [preview,present]=useState<Link>()
 const [hovered,setHovered]=useState<string>()
 const [rule,setRule]=useState({km:100,width:120})
 const current=useRef(props)
 const painter=useRef<(mode:'change'|'pose'|'peek'|'size')=>void>(()=>{})
 const drawing=useRef<number>(0)
 const lastHover=useRef<string|undefined>(undefined)
 current.current=props
 useLayoutEffect(()=>{
   const root=holder.current!,tag=root.querySelector<HTMLElement>('.od-pins')!
   const [map,roads,sparks]=Array.from(root.querySelectorAll('canvas')).map(brush)
   const motion=matchMedia('(prefers-reduced-motion:reduce)').matches
   let now=performance.now(),started=now,flight=0,from:Camera,to:Camera,cam:Camera
   let scene:Frame,lanes:Lane[]=[],previous=A()
   let needsPaint=true,alive=true,sceneDirty=true,dragging=false,hoverPick:Link|undefined
   let presented=''
   let clockTime=507,previousPaint=0,previousShow=0
   let data:Cartography[]=[]
   let moving=false,staleCamera=false
   let pressed:{x:number,y:number,id:number,origin:Camera}|undefined
   let hoverTimer=0
   function A(){return current.current.aim}
   function render(){
     if(!alive)return
     if(!drawing.current)drawing.current=requestAnimationFrame(tick)
   }
   const tile=()=>{sceneDirty=true;render()}
   const request=()=>{needsPaint=true;render()}
   const resizeAll=(initial=false)=>{
     const w=root.clientWidth,h=root.clientHeight
     if(w<80||h<80)return
     scene={w,h,ox:w*.51,oy:h*.52,dpr:Math.min(1.7,window.devicePixelRatio||1)}
     for(const layer of [map,roads,sparks])resize(layer,scene)
     const picked=A().pick
     to=current.current.comparePoint&&current.current.renderKey&&picked?frameEvidence(picked):overview(A(),scene)
     if(initial&&A().scope!=='network'&&!motion){
       cam=from={...to,span:Math.min(39,to.span*2.27),y:to.y+to.span*.043}
       started=performance.now()+160;flight=1460
     }else{cam=from=to;flight=0}
     request();tile()
   }
   const fly=(target:Camera,duration:number)=>{
     from=cam;to=target
     started=performance.now()
     if(motion){cam=to;flight=0}
     else flight=duration
     tile();request()
   }
   function frameEvidence(link:Link){
      const peer=current.current.comparePoint
      if(!peer||!current.current.renderKey)return framePair(link,scene)
      const xy=[merc(link.start),merc(link.end),merc(peer.xy),merc([113.745,31.024])]
      const xx=xy.map(v=>v[0]),yy=xy.map(v=>v[1])
      const minX=Math.min(...xx),maxX=Math.max(...xx),minY=Math.min(...yy),maxY=Math.max(...yy)
      return {x:(minX+maxX)*.5,y:(minY+maxY)*.5,
         span:Math.max(2.22,(maxX-minX)*1.8,(maxY-minY)*1.85*scene.w/scene.h)}
   }
   const active=()=>current.current.renderKey?hoverPick??A().pick:current.current.paired??hoverPick??A().rows.find(r=>r.id===(current.current.peek||lastHover.current))??A().pick
   const onWheel=(e:WheelEvent)=>{
     if(e.ctrlKey||e.metaKey||!cam)return
     e.preventDefault()
     const b=root.getBoundingClientRect()
     fly(atZoom(flight?to:cam,scene,Math.exp(clamp(e.deltaY,-205,205)*.0028),e.clientX-b.left,e.clientY-b.top),230)
   }
   const over=(r?:Link)=>{
     if(hoverPick===r)return
     hoverPick=r
     present(r)
     root.classList.toggle('selectable',!!r)
     request()
   }
   const start=(e:PointerEvent)=>{
     if(!cam||e.button!==0||!e.isPrimary||(e.target as Element).closest('button'))return
     pressed={x:e.clientX,y:e.clientY,id:e.pointerId,origin:cam}
     root.setPointerCapture(e.pointerId)
     flight=0
     clearTimeout(hoverTimer)
   }
   const point=(e:PointerEvent)=>{
     if(pressed&&pressed.id===e.pointerId){
       const x=e.clientX-pressed.x,y=e.clientY-pressed.y
       if(!dragging&&Math.abs(x)+Math.abs(y)<4)return
       dragging=true;over()
       root.classList.add('grabbing')
       cam=to=move(pressed.origin,scene,x,y)
       tile();request();return
     }
     clearTimeout(hoverTimer)
     if((e.target as Element).closest('button')||moving||current.current.paired){over();return}
     const b=root.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top
     hoverTimer=window.setTimeout(()=>{if(!moving&&!pressed)over(nearRoute(x,y,lanes))},76)
   }
   const end=(e:PointerEvent)=>{
     if(!pressed||pressed.id!==e.pointerId)return
     if(root.hasPointerCapture(e.pointerId))root.releasePointerCapture(e.pointerId)
     if(!dragging&&e.type==='pointerup'){
       const b=root.getBoundingClientRect(),r=nearRoute(e.clientX-b.left,e.clientY-b.top,lanes)
       if(r)current.current.choose(r,true)
     }
     dragging=false;pressed=undefined
     root.classList.remove('grabbing')
     over();tile();request()
   }
   const leave=()=>{clearTimeout(hoverTimer);if(!pressed)over()}
   function tick(ts:number){
     drawing.current=0
     const dt=clamp(ts-now,0,65);now=ts
     if(!alive||!scene)return
     const details=current.current
     const a=A()
     if(!details.halt&&!motion)clockTime+=dt
     if(flight>0){
       const p=clamp((ts-started)/flight)
       const k=flight<320?1-(1-p)**3:p*p*(3-2*p)
       const span=from.span*(to.span/from.span)**k
       const f=Math.abs(to.span-from.span)<.0001?k:(span-from.span)/(to.span-from.span)
       cam={x:from.x+(to.x-from.x)*f,y:from.y+(to.y-from.y)*f,span}
       if(p>=1){cam=to;flight=0}
       needsPaint=sceneDirty=true
     }
     moving=flight>0||dragging
     if(moving!==staleCamera){
       sceneDirty=needsPaint=true
       const sample=moving?{...scene,dpr:Math.min(scene.dpr,.66)}:scene
       resize(map,sample);resize(roads,sample)
     }
     staleCamera=moving
     const selected=active()
     if(sceneDirty){
       ground(map.context,scene,cam,a,data,moving)
       sceneDirty=false
     }
     if(needsPaint){
       lanes=lanesFor(a,scene,cam,selected?.id)
       plate(roads.context,scene,cam,a,lanes,selected,moving)
       if(moving){
         tag.classList.add('flying')
         for(const el of tag.querySelectorAll<HTMLButtonElement>('[data-major]')){
           const [x,y]=project(merc([Number(el.dataset.lon),Number(el.dataset.lat)]),scene,cam)
           el.style.transform='translate3d('+Math.round(x-Number(el.dataset.x))+'px,'+Math.round(y-Number(el.dataset.y))+'px,0)'
         }
       }else{
         const avoid=Array.from(root.parentElement!.querySelectorAll<HTMLElement>('[data-avoid]')).map(el=>{
           const rect=el.getBoundingClientRect(),bbox=root.getBoundingClientRect()
           return {left:rect.left-bbox.left,top:rect.top-bbox.top,width:rect.width,height:rect.height}
         })
         // Hovering a city never moves its text away from the pointer.
         const points=pointsFor(a,a.pick)
         if(details.renderKey&&details.comparePoint){
           const other=details.comparePoint
           const at=points.findIndex(p=>p.label===other.name)
           if(at>=2)points.splice(at,1)
           points.splice(2,0,{label:other.name,xy:other.xy,id:other.known?other.id:'unreported',role:'peer'})
         }
         if(a.scope==='xiaogan'&&cam.span<4.1)points.splice(2,0,{label:'云梦县',xy:[113.745,31.024],role:'peer',id:'county'})
         const pins=arrange(cam,scene,points,avoid)
         stems(roads.context,pins,a.kind)
         tag.classList.remove('flying')
         for(const el of tag.querySelectorAll<HTMLButtonElement>('[data-major]'))el.style.transform=''
         setLabels(pins)
         const per=scale(scene,cam)/(111.32*Math.cos(latitude(cam.y)*Math.PI/180))
         const km=[1,2,5,10,20,50,100,200,500,1000].find(k=>k*per>=65)??1000
         setRule({km,width:Math.round(km*per)})
       }
       previousPaint=ts;needsPaint=false
     }
     if(moving||previousPaint===ts||ts-previousShow>=1000/62||motion||details.halt){
       animate(sparks.context,scene,cam,a,lanes,clockTime,selected,moving)
       previousShow=ts
     }
     if(!moving&&details.renderKey&&presented!==details.renderKey&&details.settled&&lanes.length){
        presented=details.renderKey
        details.settled(details.renderKey)
     }
     if(moving||!motion&&!details.halt&&!document.hidden)render()
   }
   painter.current=mode=>{
     if(!scene)return
     const a=A(),message=current.current.aimAt
     if(mode==='size'){resizeAll();return}
     if(mode==='pose'&&message){
       leave()
       if(message.type==='zoom')fly(atZoom(flight?to:cam,scene,message.factor??1),315)
       else if(message.type==='focus'&&message.link)fly(frameEvidence(message.link),1050)
       else if(message.type==='wide')fly({x:110,y:merc([110,32])[1],span:62},1300)
       else fly(overview(a,scene),890)
     }else if(mode==='change'){
       leave()
       if(a.scope!==previous.scope||a.kind!==previous.kind)fly(overview(a,scene),1080)
       previous=a
     }
     request()
   }
   root.addEventListener('wheel',onWheel,{passive:false})
   root.addEventListener('pointerdown',start);root.addEventListener('pointermove',point)
   root.addEventListener('pointerup',end);root.addEventListener('pointercancel',end)
   root.addEventListener('pointerleave',leave)
   document.addEventListener('visibilitychange',request)
   resizeAll(true)
   const observer=new ResizeObserver(()=>{
     if(scene?.w!==root.clientWidth||scene?.h!==root.clientHeight)resizeAll()
   })
   observer.observe(root)
   prepare(tile,b=>{data=b;tile()})
   return ()=>{
     alive=false
     clearTimeout(hoverTimer)
     if(drawing.current)cancelAnimationFrame(drawing.current)
     drawing.current=0
     observer.disconnect()
     root.removeEventListener('wheel',onWheel)
     root.removeEventListener('pointerdown',start);root.removeEventListener('pointermove',point)
     root.removeEventListener('pointerup',end);root.removeEventListener('pointercancel',end)
     root.removeEventListener('pointerleave',leave)
     document.removeEventListener('visibilitychange',request)
   }
 },[])
 useLayoutEffect(()=>{painter.current('change')},[props.aim,props.renderKey])
 useLayoutEffect(()=>{if(props.aimAt)painter.current('pose')},[props.aimAt])
 useLayoutEffect(()=>{lastHover.current=hovered;painter.current('peek')},[props.peek,props.halt,hovered])
 return <div className="od-stage" ref={holder}>
   <canvas aria-hidden="true"/><div className="od-haze"/><canvas aria-hidden="true"/><canvas role="img" aria-label="按地理位置绘制的联系方向与强度"/>
   <div className="od-vignette"/><div className="od-pins">
     {labels.map(p=><button key={p.role+p.id+p.label} className={'od-pin '+p.role+(p.id==='unreported'?' unreported':'')+(p.id===props.peek?' lit':'')}
       data-major={p.role==='town'?undefined:'yes'} data-lon={p.xy[0]} data-lat={p.xy[1]} data-x={p.x} data-y={p.y}
       style={{left:p.left,top:p.top,width:p.width,height:p.height}}
       onMouseEnter={()=>p.id!=='center'&&p.id!=='county'&&setHovered(p.id)} onMouseLeave={()=>setHovered(undefined)}
       onClick={()=>{
         if(p.id==='unreported'){return}
         if(p.id==='county'){props.county();return}
         const hit=props.aim.rows.find(x=>x.id===p.id)??props.aim.pick
         if(hit)props.choose(hit,true)
       }}><Type>{p.label}</Type></button>)}
   </div>
   {!props.paired&&preview&&preview.id!==props.aim.pick?.id&&<div className="od-preview"><Type>{routeLine(preview)}　{reading(preview)}</Type></div>}
   <div className="od-scale"><i style={{width:rule.width}}/><Type>{rule.km} 公里</Type></div>
 </div>
}
