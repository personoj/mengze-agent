import {memo,useLayoutEffect,useRef} from 'react'
import {url} from './materials.tsx'

const tied='M213 256C213 282 252 282 250 255C249 240 214 208 210.5 191C205 160 253 158 249 189C247 205 210 241 210 257Q210 264 215 270C196 293 167 268 148 271L138 275'
const loose='M213 256C203 272 175 277 155 249C136 222 169 193 184 220C210 266 128 293 104 255C81 218 135 208 143 231C151 253 105 263 69 249'
type Point={x:number,y:number}
const count=54
function samples(curve:string){
  const path=document.createElementNS('http://www.w3.org/2000/svg','path')
  path.setAttribute('d',curve)
  const length=path.getTotalLength()
  return Array.from({length:count+1},(_,i)=>{
    const {x,y}=path.getPointAtLength(length*i/count)
    return {x,y}
  })
}
function stroke(links:Point[]){
  const f=(n:number)=>n.toFixed(2)
  let d='M'+f(links[0].x)+' '+f(links[0].y)
  for(let i=1;i<count;i++){
    const p=links[i],n=links[i+1]
    d+='Q'+f(p.x)+' '+f(p.y)+' '+f((p.x+n.x)/2)+' '+f((p.y+n.y)/2)
  }
  const end=links[count]
  return d+'L'+f(end.x)+' '+f(end.y)
}
const ease=(f:number)=>{const t=Math.max(0,Math.min(1,f));return t*t*(3-2*t)}
function length(points:Point[]){
  let length=0
  for(let i=0;i<count;i++)length+=Math.hypot(points[i+1].x-points[i].x,points[i+1].y-points[i].y)
  return length/count
}
export const Cord=memo(function Cord({id,open}:{id:string,open:boolean}){
  const ref=useRef<SVGPathElement>(null),fray=useRef<SVGGElement>(null)
  useLayoutEffect(()=>{
    const path=ref.current,tip=fray.current
    if(!path||!tip||!open)return
    const put=(curve:string,last:Point)=>{
      path.setAttribute('d',curve)
      tip.setAttribute('transform',`translate(${last.x} ${last.y})`)
    }
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){put(loose,{x:69,y:249});return}
    const closed=samples(tied),rest=samples(loose)
    const p=closed.map(v=>({...v})),previous=closed.map(v=>({...v}))
    const first=length(closed),last=length(rest)
    // Let the free end lead. Successive portions slip over the two buttons.
    // Project neighbouring points back to a fixed length to keep tension;
    // a little inertia at the tail lets it spring into the last loose loop.
    function integrate(t:number){
      const step=first+(last-first)*ease(t/.72)
      for(let i=1;i<=count;i++){
        const u=i/count
        const elapsed=(t-(1-u)*.18)/.55
        const release=ease(elapsed)
        const force=Math.sin(Math.PI*release)
        const x=closed[i].x*(1-release)+rest[i].x*release-(21+u*34)*force
        const y=closed[i].y*(1-release)+rest[i].y*release+Math.sin(u*7-5*release)*force*(24+11*u)
        const point=p[i],past=previous[i],dx=point.x-past.x,dy=point.y-past.y
        past.x=point.x;past.y=point.y
        point.x+=dx*.72+(x-point.x)*.24
        point.y+=dy*.72+(y-point.y)*.24
      }
      for(let k=0;k<8;k++)for(let i=0;i<count;i++){
        const lo=p[i],hi=p[i+1],dx=hi.x-lo.x,dy=hi.y-lo.y
        const stretch=1-step/Math.max(.001,Math.hypot(dx,dy))
        const ratio=(stretch<0?stretch*.24:stretch)*(i?.5:1)
        if(i){lo.x+=dx*ratio;lo.y+=dy*ratio}
        hi.x-=dx*ratio;hi.y-=dy*ratio
      }
    }
    let frame=0,step=0
    const start=performance.now()
    const play=(now:number)=>{
      const elapsed=Math.min(1,Math.max(0,(now-start)/885))
      while(step/89<elapsed){integrate(++step/89)}
      // The woven cord resists a tight kink even when a loop goes slack.
      const smooth=p.map((v,i)=>i===0||i===count?v:{
        x:(p[i-1].x+v.x*1.8+p[i+1].x)/3.8,
        y:(p[i-1].y+v.y*1.8+p[i+1].y)/3.8,
      })
      put(stroke(smooth),p[count])
      if(elapsed<1)frame=requestAnimationFrame(play)
    }
    frame=requestAnimationFrame(play)
    return()=>cancelAnimationFrame(frame)
  },[open,id])
  const target='#'+id+'cotton'
  return <svg viewBox="0 0 460 410" fill="none" className="envelope-cord" aria-hidden="true">
    <defs><path ref={ref} id={id+'cotton'} d={tied}/></defs>
    <g strokeLinecap="round" strokeLinejoin="round">
      <use href={target} stroke="#794214" strokeWidth="5.4" transform="translate(.9 2.6)" strokeOpacity=".39" filter={url(id+'blot')}/>
      <use href={target} stroke="#6c2b1c" strokeWidth="4.6"/>
      <use href={target} stroke="#a54529" strokeWidth="3.44"/>
      <use href={target} stroke="#ed9360" strokeWidth=".95" transform="translate(-.63 -.48)"/>
      <use href={target} stroke="#ffd194" strokeWidth="2.6" strokeDasharray=".42 3.05" opacity=".49"/>
      <g ref={fray} transform="translate(138 275)">
        <path d="M0 -1l-6 -1-5 2m11-1-10 5m12-5-4 5" stroke="#8e4728" strokeWidth="1.15"/>
        <path d="m1 0-5 3-6 1M-1-2l-9 1" stroke="#e8a66d" strokeWidth=".91"/>
      </g>
    </g>
  </svg>
})
