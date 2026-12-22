import { useEffect, useRef } from 'react'
import type { WorkOrder } from './art.ts'
import { canvasSurface, getMaster } from './art.ts'
import './pouch.css'

const rows=858,cols=624
const clamp=(x:number)=>Math.max(0,Math.min(1,x))
function soft(l:number,h:number,x:number){
  const t=clamp((x-l)/(h-l))
  return t*t*(3-2*t)
}
const sq=(x:number)=>x*x
const bell=(x:number)=>Math.exp(-x*x)
type Surface={samples:Int32Array,matte:Float32Array,gloss:Float32Array,coverage:Uint8Array}
let surface:Surface|undefined

// A thin laminated stand-up pouch. Generate its shell once, in object space.
// Bulging front face, heat seals, zip rails, a folded base, small corner pleats
// and a die-cut notch all contribute to the normals used for studio lighting.
function mold():Surface{
  const n=rows*cols
  const samples=new Int32Array(n),matte=new Float32Array(n),gloss=new Float32Array(n)
  const coverage=new Uint8Array(n),z=new Float32Array(n)
  for(let y=0;y<rows;y++){
    const yf=(y+.5)/rows
    const side=.057+.023*Math.sin(yf*5.1)+.006*Math.cos(yf*9.8)+.008*bell((yf-.17)/.056)
    const seamNotch=.021*clamp(1-Math.abs(yf-.087)*160)
    const v0=soft(.112,.197,yf)*soft(1,.878,yf)
    const zip=.003*bell((yf-.099)*305)-.006*bell((yf-.113)*263)+.0065*bell((yf-.105)*326)
    const heat=bell((yf-.047)*51)+bell((yf-.942)*50)
    for(let x=0;x<cols;x++){
      const i=y*cols+x,xf=(x+.5)/cols
      const right=xf>.5
      const edge=side+.0027*Math.sin(29*yf+(right?.7:2))+.002*Math.cos(yf*43.17)
      const u=(xf-edge)/(1-2*edge)
      const near=Math.min(u,1-u),sideDist=near*(1-2*edge)
      const top=.022+.002*Math.sin(182*xf)+.007*sq(xf-.45)
      const bottom=.975-.041*Math.pow(Math.abs(2*xf-1),3)+.003*Math.sin(9*xf)
      const round=Math.abs(xf-.5)>.36?.018*Math.pow((Math.abs(xf-.5)-.36)*13,3):0
      const alpha=clamp(Math.min((sideDist-seamNotch)*cols+.7,(yf-top-round)*rows+.7,(bottom-yf-round*.8)*rows+.7))
      if(!alpha){samples[i]=-1;continue}
      coverage[i]=Math.round(alpha*255)
      const v=(yf-.022)/(bottom-.022)
      const press=soft(0,.12,near)
      const center=soft(0,.22,near)
      const half=.5-Math.abs(u-.5)
      const swell=.16*Math.pow(Math.max(0,Math.sin(Math.PI*u)),.49)*v0*(.78+.2*yf+.08*Math.sin(v*4.4))
      const mouth=.0028*bell((yf-.063)*230)+zip*(.5+.5*press)
      const bottomGusset=.012*Math.sin(Math.min(1,half/.09)*Math.PI)*soft(.68,.91,yf)
      const folds=(
          .0014*Math.sin(153*u+19*yf)+.002*Math.sin(89*u-29*yf)+.0011*Math.cos(188*u-37*yf)
         ) * (1-.94*center)*v0
      const topCrease=.0085*bell((yf-.098-near*.72)*92)*Math.exp(-14*near)
                        -.004*bell((yf-.139-near*.41)*128)*Math.exp(-7*near)
      const baseCrease=.014*bell((yf-.95+near*.62)*65)*Math.exp(-8*near)
                        -.008*bell((yf-.892+near*.37)*103)*Math.exp(-11*near)
      const wrinkle=.0019*Math.sin(33*u+7*yf+Math.cos(yf*18))+.0021*Math.cos(19*u+23*yf)
      const strip=.00077*Math.cos(xf*368)*heat
      z[i]=swell+mouth+bottomGusset+folds+topCrease+baseCrease+wrinkle*press+strip
      // Printed artwork spans the surface's arc, with more material on the curved edges.
      const su=clamp(u+.017*Math.sin(u*2*Math.PI)*v0)
      const sv=clamp(v-.018*Math.sin(v*2*Math.PI)*center+.017*(1-press)*(v-.5))
      samples[i]=4*(Math.round(sv*1407)*1024+Math.round(su*1023))
    }
  }
  let seed=7713
  for(let i=0;i<n;i++){
    if(samples[i]===-1)continue
    const dx=(z[i-1]-z[i+1])*cols*.52,dy=(z[i-cols]-z[i+cols])*cols*.52
    const inv=1/Math.sqrt(1+dx*dx+dy*dy)
    const nx=dx*inv,ny=dy*inv,nz=inv
    const x=i%cols/cols,y=(i/cols|0)/rows
    const rx=2*nx*nz,ry=2*ny*nz,rz=2*nz*nz-1
    const dot=clamp(-.42*nx-.63*ny+.68*nz)
    const softbox=bell((rx+.44)*4.4)*bell((ry+.13)*.95)*soft(-.25,.31,rz)
    const stripe=bell((rx-.84)*12.7)*bell((ry-.10)*1.5)*soft(-.15,.41,rz)
    const foil=bell((ry+.65)*5.3)*bell((rx+.12)*1.9)*soft(-.15,.41,rz)
    const creaseGlow=Math.abs(Math.sin(385*x))*(y<.052||y>.93?.034:0)
    const highlight=(softbox*.25+stripe*.44+foil*.19+.046*sq(1-nz)+creaseGlow)
    const occlusion=1-.12*bell((y-.113)*177)-.15*bell((y-.94)*49)
    seed=(Math.imul(seed,1103515245)+12345)>>>0
    const grain=seed/4294967296
    matte[i]=(.759+.341*dot)*occlusion+.024*(grain-.5)
    gloss[i]=clamp(highlight*(.94+.12*grain))
  }
  return {samples,matte,gloss,coverage}
}
const ready=new Map<string,HTMLCanvasElement>()
export function pouchCanvas(job:WorkOrder){
  const key=[job.style,job.name,job.title].join('|')
  if(ready.has(key))return ready.get(key)!
  surface??=mold()
  const {samples,matte,gloss,coverage}=surface
  const print=getMaster(job).getContext('2d')!.getImageData(0,0,1024,1408).data
  const c=canvasSurface(cols,rows).getContext('2d')!
  const layer=c.createImageData(cols,rows)
  for(let i=0;i<samples.length;i++){
    const j=samples[i]
    if(j===-1)continue
    const k=i*4,g=gloss[i],v=matte[i]*(1-g)
    layer.data[k]=print[j]*v+g*255
    layer.data[k+1]=print[j+1]*v+g*255
    layer.data[k+2]=print[j+2]*v+g*241
    layer.data[k+3]=coverage[i]
  }
  c.putImageData(layer,0,0)
  if(ready.size>24)ready.delete(ready.keys().next().value!)
  ready.set(key,c.canvas)
  return c.canvas
}
export function Pouch({job,className=''}:{job:WorkOrder,className?:string}){
  const ref=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const ctx=ref.current?.getContext('2d')
    if(!ctx)return
    ctx.clearRect(0,0,cols,rows)
    ctx.drawImage(pouchCanvas(job),0,0)
  },[job.name,job.style,job.title])
  return <span className={'pouch '+className}><canvas ref={ref} width={cols} height={rows} aria-label={job.name+'的'+job.title+'打样袋'}/></span>
}
