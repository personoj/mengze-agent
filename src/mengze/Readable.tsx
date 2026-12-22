import { memo,useLayoutEffect,useRef } from 'react'
import type { ReactNode } from 'react'
import { needsCoverage } from '../ink.ts'

/* A few remote Windows desktops rasterize Han characters at one bit. Use
   native text for layout, copying, finding and selection. In that environment
   only, repaint its glyphs at the browser's exact positions. This also keeps
   proportional figures aligned when a streamed paragraph wraps mid-number. */
const useInk=needsCoverage()
const sheet=useInk?document.createElement('canvas'):undefined
function raster(root:HTMLElement,overlay:HTMLCanvasElement){
  if(!sheet||!root.isConnected||!root.clientWidth||!root.clientHeight)return
  const rect=root.getBoundingClientRect()
  if(rect.width<12||rect.height>2300||rect.height*rect.width>1600000)return
  const ratio=Math.max(1,Math.min(devicePixelRatio,2)),k=ratio<1.5?4:2
  const w=Math.ceil(rect.width*ratio),h=Math.ceil(rect.height*ratio)
  const c=sheet.getContext('2d'),out=overlay.getContext('2d')
  if(!c||!out)return
  sheet.width=w*k;sheet.height=h*k
  c.scale(k*ratio,k*ratio)
  const tree=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  const range=document.createRange()
  let el:Node|null,painted=0
  while((el=tree.nextNode())){
    if(!el.parentElement||!el.textContent)continue
    const style=getComputedStyle(el.parentElement)
    const size=parseFloat(style.fontSize)
    c.font=style.fontStyle+' '+style.fontWeight+' '+size+'px '+style.fontFamily
    c.fillStyle=style.color
    c.textBaseline='alphabetic'
    const measures=c.measureText('我m')
    const ascent=measures.fontBoundingBoxAscent
    const descent=measures.fontBoundingBoxDescent
    let n=0
    for(const letter of el.textContent){
      const start=n
      n+=letter.length
      if(/\s/.test(letter))continue
      range.setStart(el,start);range.setEnd(el,n)
      const box=range.getClientRects()[0]
      if(!box||box.width<.1)continue
      const x=box.left-rect.left
      const baseline=box.top-rect.top+(box.height+ascent-descent)/2
      c.fillText(letter,x,baseline)
      painted++
    }
  }
  if(!painted)return
  overlay.width=w;overlay.height=h
  overlay.style.width=w/ratio+'px';overlay.style.height=h/ratio+'px'
  out.imageSmoothingEnabled=true;out.imageSmoothingQuality='high'
  out.drawImage(sheet,0,0,w,h)
  root.dataset.crisp='true'
}
export const Readable=memo(function Readable({children,className=''}:{children:ReactNode,className?:string}){
 const host=useRef<HTMLDivElement>(null)
 const plate=useRef<HTMLCanvasElement>(null)
 useLayoutEffect(()=>{
   if(!useInk||!host.current||!plate.current)return
   const box=host.current,canvas=plate.current
   let raf=0,live=true,visible=false
   function schedule(){
     cancelAnimationFrame(raf)
     if(!live||!visible||document.fonts.status!=='loaded')return
     raf=requestAnimationFrame(()=>{
       if(!live||!visible)return
       try{raster(box,canvas)}catch{delete box.dataset.crisp}
     })
   }
   const observer=new ResizeObserver(()=>{
     if(!visible){delete box.dataset.crisp;return}
     // A resize may arrive while reading the paragraph. Repaint in the
     // same frame when possible, so the fallback glyphs never flash.
     if(document.fonts.status==='loaded'){
       cancelAnimationFrame(raf)
       try{raster(box,canvas)}catch{delete box.dataset.crisp}
     }else{delete box.dataset.crisp;schedule()}
   })
   const observer2=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)schedule()},{rootMargin:'140px'})
   observer.observe(box);observer2.observe(box)
   document.fonts.addEventListener('loadingdone',schedule)
   void document.fonts.ready.then(schedule)
   return()=>{
     live=false
     cancelAnimationFrame(raf)
     delete box.dataset.crisp
     observer.disconnect();observer2.disconnect()
     document.fonts.removeEventListener('loadingdone',schedule)
   }
 },[children])
 return <div className={'mz-readable '+className} ref={host}>{children}{useInk&&<canvas aria-hidden ref={plate}/>}</div>
})
