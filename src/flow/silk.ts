import {clamp,routePosition,type Lane} from './projection.ts'

type C=CanvasRenderingContext2D
type Ink={rim:string,pale:string,tip:string,spark:string,glow:string}
const tau=Math.PI*2
const fade=(x:number)=>clamp(x)
type Ribbon={x:Float32Array,y:Float32Array,nx:Float32Array,ny:Float32Array,r:Float32Array,count:number,tear:number}
/** Sample each filament in the local normal frame of the selected trajectory.
 * The bundle opens in the middle, catches the light and winds back to a point. */
const frames=new WeakMap<Lane,Ribbon>()
function band(l:Lane){
 const before=frames.get(l)
 if(before)return before
 const n=Math.floor(clamp(l.span/5,36,152))
 const buf=()=>new Float32Array(n+1)
 const x=buf(),y=buf(),nx=buf(),ny=buf(),r=buf()
 const size=clamp(5.7+l.span*.024,6,26)
 for(let i=0;i<=n;i++){
   const t=i/n
   const [px,py]=routePosition(l,t)
   const tangentX=l.tx-l.sx+4*l.flex*(1-2*t)
   const tangentY=l.ty-l.sy-4*l.loft*(1-2*t)
   const inv=1/(Math.hypot(tangentX,tangentY)||1)
   x[i]=px;y[i]=py
   nx[i]=-tangentY*inv;ny[i]=tangentX*inv
   r[i]=Math.sin(Math.PI*t)**.78*size*(.75+.25*Math.sin(2.2*tau*t+.5))
 }
 const b={x,y,nx,ny,r,count:n,tear:size}
 frames.set(l,b)
 return b
}
/** Ground return and sparse vertical ticks provide a stable depth cue. */
export function underprint(g:C,l:Lane,ink:Ink){
 if(l.span<84||l.span>2600)return
 g.save()
 g.lineCap='round'
 g.globalCompositeOperation='source-over'
 g.strokeStyle='#031620'
 g.lineWidth=4;g.globalAlpha=.27
 g.beginPath();g.moveTo(l.sx,l.sy);g.lineTo(l.tx,l.ty);g.stroke()
 g.strokeStyle='#bad5c7';g.globalAlpha=.47
 g.lineWidth=.8;g.setLineDash([1,6]);g.stroke()
 g.setLineDash([])
 const n=clamp(Math.floor(l.leg/26),4,35)
 for(let i=1;i<n;i++){
   const t=i/n
   const x=l.sx+(l.tx-l.sx)*t,y=l.sy+(l.ty-l.sy)*t
   const [u,v]=routePosition(l,t)
   const shade=g.createLinearGradient(x,y,u,v)
   shade.addColorStop(0,'#cceac500')
   shade.addColorStop(.74,ink.rim+'36')
   shade.addColorStop(1,ink.pale+'73')
   g.strokeStyle=shade;g.lineWidth=.9
   g.beginPath();g.moveTo(x,y);g.lineTo(u,v);g.stroke()
   g.fillStyle=ink.pale;g.fillRect(x-.8,y-.7,1.6,1.4)
 }
 g.restore()
}
export function silk(g:C,l:Lane,ink:Ink,time:number){
 if(l.span<32||l.leg>3800)return
 const {count:n,x,y,nx,ny,r,tear}=band(l)
 const speed=time*.0007
 g.save()
 g.globalCompositeOperation='lighter'
 const f=clamp(l.leg/245,.35,1)
 const k=tear>9?13:8
 const dots=tear>9?47:25
 for(let strand=0;strand<k;strand++){
   const a=2*strand/(k-1)-1
   const depth=.72+.27*Math.sin(strand*2.86+speed)
   const sel=strand===3||strand===k-4
   g.beginPath()
   for(let i=0;i<=n;i++){
     const t=i/n
     const radius=r[i]
     const spin=t*tau*(1.09+.21*a)+strand*.9-speed
     const off=radius*(a*(.84+.26*Math.cos(t*7.7-speed))+.24*Math.cos(spin))
     const u=x[i]+nx[i]*off
     const v=y[i]+ny[i]*off-radius*.29*Math.sin(spin)
     if(i===0)g.moveTo(u,v)
     else g.lineTo(u,v)
   }
   g.strokeStyle=sel?ink.pale:strand%3?ink.rim:ink.tip
   g.lineWidth=sel?1.16:.72
   g.globalAlpha=f*depth*(sel?.67:.30)
   g.stroke()
 }
 for(let j=0;j<dots;j++){
   const seed=(j*.61803398875+.5)%1
   const progress=(time*.00018*(.71+.70*seed)+j*.27421)%1
   const i=Math.min(n-1,Math.floor(progress*n)),u=n*progress-i
   const wand=(.62+seed*.93)*Math.sin(j*11.27+3.8*progress+speed*.22)
   const off=r[i]*wand
   const cx=x[i]*(1-u)+x[i+1]*u+nx[i]*off
   const cy=y[i]*(1-u)+y[i+1]*u+ny[i]*off
   const strength=fade(Math.sin(tau*.5*progress)*3)*(.63+.37*Math.sin(j*11.2+speed*3))
   const radius=.54+seed*.84
   g.fillStyle=j%3?ink.pale:ink.tip
   g.globalAlpha=strength*f
   g.beginPath();g.arc(cx,cy,radius,0,tau);g.fill()
   if(j%6===0){g.globalAlpha*=.21;g.beginPath();g.arc(cx,cy,3.3,0,tau);g.fill()}
 }
 g.restore()
}
export function station(g:C,x:number,y:number,time:number,ink:Ink,r:number,selected:boolean){
 g.save()
 g.translate(x,y)
 const swing=time*.00031
 const size=r*(selected?1.45:1.08)
 g.globalCompositeOperation='source-over'
 g.scale(1,.70)
 const pool=g.createRadialGradient(0,0,size*.25,0,0,size*1.23)
 pool.addColorStop(0,'#0d1a20bb');pool.addColorStop(.87,'#0e1e29ab');pool.addColorStop(1,'#35627400')
 g.fillStyle=pool
 g.beginPath();g.arc(0,0,size*1.3,0,tau);g.fill()
 g.globalCompositeOperation='lighter'
 g.lineWidth=1;g.strokeStyle=ink.pale
 g.globalAlpha=.83
 g.beginPath();g.arc(0,0,size,0,tau);g.stroke()
 g.globalAlpha=.53
 for(let j=0;j<32;j++){
    const h=j/32*tau+swing
    const h1=Math.cos(h),h2=Math.sin(h),k=size+3
    const d=k+(j%4===0?4:1.7)
    g.beginPath();g.moveTo(h1*k,h2*k);g.lineTo(h1*d,h2*d);g.stroke()
 }
 for(let j=0;j<2;j++){
    const theta=swing*1.7+j*Math.PI
    g.strokeStyle=ink.pale;g.lineWidth=1.6;g.globalAlpha=.86
    g.beginPath();g.arc(0,0,size+2.8,theta,theta+tau*.089);g.stroke()
 }
 g.restore()
}
