import {silk,station,underprint} from './silk.ts'
import {home,type Link,type Family,type XY} from '../../shared/flows.ts'
import {clamp,merc,project,routePosition,scale,type Camera,type Frame,type Label,type Lane,type Cartography,type Aim} from './projection.ts'

type C=CanvasRenderingContext2D
const pi=Math.PI,cycle=2*pi
export const palette={
 people:{rim:'#60cfbf',pale:'#ccfff0',tip:'#f1fff8',spark:'#b2ffdd',glow:'#00c39d'},
 capital:{rim:'#e5a963',pale:'#ffdb93',tip:'#fffde2',spark:'#ffcc74',glow:'#e88634'},
 tech:{rim:'#85affd',pale:'#d0deff',tip:'#ffffff',spark:'#bddcff',glow:'#5388ff'},
}
const selection={rim:'#f7c276',pale:'#ffe7a3',tip:'#ffffec',spark:'#ffdc7f',glow:'#fd9d41'}
const bright={rim:'#b6f2e8',pale:'#f3ffe4',tip:'#ffffff',spark:'#abffe9',glow:'#2ae4c1'}
type Ink=typeof selection
const color=(k:Family,chosen:boolean)=>!chosen?palette[k]:k==='capital'?bright:selection
const context=(w:number,h=w)=>{
 const e=document.createElement('canvas')
 e.width=w;e.height=h
 return e.getContext('2d')!
}
function ellipse(g:C,x:number,y:number,a:number,b:number,paint:string,width=0){
 g.beginPath();g.ellipse(x,y,a,b,0,0,cycle)
 if(width){g.strokeStyle=paint;g.lineWidth=width;g.stroke()}
 else {g.fillStyle=paint;g.fill()}
}
function path(g:C,l:Lane,j=0){
 g.beginPath()
 g.moveTo(l.sx,l.sy)
 g.quadraticCurveTo((l.sx+l.tx)*.5+l.flex*2+j*.36,(l.sy+l.ty)*.5-l.loft*2-j,l.tx,l.ty)
}
function line(g:C,ink:string,width:number,alpha:number){
 g.strokeStyle=ink;g.globalAlpha=clamp(alpha);g.lineWidth=width;g.stroke()
}
function light(g:C,x:number,y:number,r:number,col:string,alpha=1){
 const id=col
 let im=lamps.get(id)
 if(!im){
  const t=context(128),grad=t.createRadialGradient(64,64,0,64,64,64)
  for(const [s,b]of [[0,'fe'],[.08,'cf'],[.2,'75'],[.38,'31'],[.69,'0a'],[1,'00']] as const)grad.addColorStop(s,col+b)
  t.fillStyle=grad;t.fillRect(0,0,128,128)
  im=t.canvas;lamps.set(id,im)
 }
 g.globalAlpha=clamp(alpha)
 g.drawImage(im,x-r,y-r,2*r,2*r)
}
const lamps=new Map<string,HTMLCanvasElement>()
const blend=(g:C,alpha:number)=>g.globalAlpha=clamp(alpha)
type Relief={image:ImageBitmap|HTMLImageElement,half?:ImageBitmap,z:number,x:number,y:number}
const relief:Relief[]=[]
let geo:Promise<Cartography[]>|undefined
const loading=new Map<number,Promise<void>>()
function prepareTile(z:number,x:number,y:number){
 let p=loading.get(z)
 if(p)return p
 const image=new Image()
 image.src='/flow/relief-'+z+'.webp'
 p=image.decode().then(async()=>{
    // Pin decoded pixels for the duration of the visit. Keeping only a URL
    // can make the compositor decode a 16-MP tile during a zoom gesture.
    const tile:Relief={image:await createImageBitmap(image).catch(()=>image),z,x,y}
    relief.push(tile)
    relief.sort((a,b)=>a.z-b.z)
    void createImageBitmap(image,{resizeWidth:image.naturalWidth/2,resizeHeight:image.naturalHeight/2,resizeQuality:'low'}).then(v=>tile.half=v).catch(()=>{})
  }).catch(()=>{loading.delete(z)})
 loading.set(z,p)
 return p
}
export function prepare(ready:()=>void,shape:(v:Cartography[])=>void){
 geo??=fetch('/flow/focus.json').then(r=>r.json()).catch(()=>[])
 void geo.then(shape)
 for(const [z,x,y]of [[8,201,97],[10,827,413],[6,44,20],[12,3338,1670]])void prepareTile(z,x,y).then(ready)
}

export function ground(g:C,f:Frame,c:Camera,a:Aim,borders:Cartography[],moving:boolean){
 const {w,h}=f
 g.globalAlpha=1;g.globalCompositeOperation='source-over'
 g.fillStyle='#091e28';g.fillRect(0,0,w,h)
 const stack:{tile:Relief,xmin:number,ymin:number,xmax:number,ymax:number,alpha:number}[]=[]
 for(let i=relief.length-1;i>=0;i--){
  const tile=relief[i]
  const {z,x,y,image}=tile
  const size=360/(1<<z)
  const l=x*size-180,t=180-y*size
  const [xmin,ymin]=project([l,t],f,c)
  const [xmax,ymax]=project([l+size*image.width/256,t-size*image.height/256],f,c)
  if(xmin>=w||ymin>=h||xmax<=0||ymax<=0)continue
  const alpha=z===6?1:z===8?clamp((59-c.span)/23):z===10?clamp((16-c.span)/5):clamp((4.7-c.span)/2)
  if(alpha<=0)continue
  stack.push({tile,xmin,ymin,xmax,ymax,alpha})
  const edge=(z===6?149:410)
  if(alpha===1&&xmin< -edge*(xmax-xmin)/image.width&&xmax>w+edge*(xmax-xmin)/image.width&&
     ymin< -edge*(ymax-ymin)/image.height&&ymax>h+edge*(ymax-ymin)/image.height)break
 }
 for(let j=stack.length-1;j>=0;j--){
  const {tile,xmin,ymin,xmax,ymax,alpha}=stack[j]
  const image=(moving||(xmax-xmin)*f.dpr<tile.image.width*.57)&&tile.half?tile.half:tile.image
  g.globalAlpha=alpha
  const sw=image.width,sh=image.height
  const sx=clamp((-xmin-2)/(xmax-xmin)),sy=clamp((-ymin-2)/(ymax-ymin))
  const ex=clamp((w+2-xmin)/(xmax-xmin)),ey=clamp((h+2-ymin)/(ymax-ymin))
  g.imageSmoothingQuality='low'
  g.drawImage(image,sx*sw,sy*sh,(ex-sx)*sw,(ey-sy)*sh,xmin+sx*(xmax-xmin),ymin+sy*(ymax-ymin),(ex-sx)*(xmax-xmin),(ey-sy)*(ymax-ymin))
 }
 g.globalAlpha=1

 if(a.scope!=='network'){
   const alpha=clamp((29-c.span)/20,.05,1)
   const k=scale(f,c)
   const unit=[.1,.25,.5,1,2,5,10].find(n=>n*k>=105)??15
   // Tick marks at the true graticule. Do not project the reference grid on
   // straight pixel intervals in the latitude direction.
   g.fillStyle='#def8df';blend(g,.15)
   const step=unit*.5
   if(!moving)for(let x=Math.floor((c.x-c.span*.6)/step)*step;x<c.x+c.span*.6;x+=step)for(let y=14;y<=56;y+=step){
      const [u,v]=project(merc([x,y]),f,c)
      if(v<=0||v>=h)continue
      g.fillRect(u-2.5,v-.4,5,.8);g.fillRect(u-.4,v-2.5,.8,5)
   }
   g.save()
   for(const county of [false,true]){
     if(county&&c.span>23)continue
     if(!county&&c.span>32)continue
     const focus=county?'云梦县':'孝感市'
     const list=borders.filter(t=>(t.name==='云梦县')===county)
     for(const t of list){
       const selected=t.name===focus
       if(!selected&&moving)continue
       g.beginPath()
       for(const ring of t.shapes){
         let lastx=NaN,lasty=NaN
         for(const xy of ring){
           const [x,y]=project(merc(xy),f,c)
           if(Math.abs(x-lastx)+Math.abs(y-lasty)<(moving?4:1.4))continue
           if(Number.isNaN(lastx))g.moveTo(x,y)
           else g.lineTo(x,y)
           lastx=x;lasty=y
         }
         g.closePath()
       }
       if(!selected){line(g,'#cce6d7',.75,alpha*.079);continue}
       const relevant=county?a.scope==='yunmeng':a.scope==='xiaogan'
       const ink=county?'#ffd998':'#94f6df'
       blend(g,(relevant?.12:.037)*alpha)
       g.fillStyle=ink;g.fill('evenodd')
       if(!moving)line(g,ink,5,.044*alpha)
       line(g,ink,relevant?1.25:.92,(relevant?.66:.3)*alpha)
     }
   }
   g.restore()
 }
 g.globalAlpha=1
}

function drawArrival(g:C,x:number,y:number,ink:Ink,n:number){
 light(g,x,y,19+n*14,ink.glow,.20+n*.29)
 blend(g,.65+n*.19)
 ellipse(g,x,y,1.4+1.75*n,1.1+1.45*n,ink.pale)
 ellipse(g,x,y,2.9+3.5*n,2.16+2.7*n,ink.pale+'85',.68)
}
function drawBeads(g:C,l:Lane,ink:Ink,mult:number){
 const steps=Math.min(180,Math.round(l.span/6))
 for(let k=0;k<steps;k++){
  const t=(k+.5)/steps
  const [x,y]=routePosition(l,t)
  const offset=Math.sin(k*32.348+l.phase)*Math.sin(k*13.212)*Math.sin(t*pi)*mult
  blend(g,.52*Math.abs(Math.sin(k*61.734)))
  ellipse(g,x+offset*.47,y+offset,1,1,ink.tip)
 }
}
export function plate(g:C,f:Frame,c:Camera,a:Aim,lanes:Lane[],picked?:Link,moving=false){
 const {w,h}=f
 g.globalCompositeOperation='source-over';g.globalAlpha=1
 g.clearRect(0,0,w,h)
 const global=a.scope==='network'
 const dense=global||a.rows.length>110
 const active=picked?lanes.find(l=>l.row.id===picked.id):undefined
 const zoom=clamp(c.span/12,.48,1)
 const ink=palette[a.kind]
 const signal=color(a.kind,true)
 const emphasis=active&&active.leg>=24
 g.lineCap='round'
 g.lineJoin='round'
 if(!moving){
   for(const l of lanes){
     if(l.strength<.28&&dense)continue
     g.beginPath()
     g.moveTo(l.sx,l.sy)
     g.quadraticCurveTo((l.sx+l.tx)/2+l.flex*2,(l.sy+l.ty)/2,l.tx,l.ty)
     line(g,'#061825',1.6+l.strength*2.8,dense?.037:.14)
   }
 }
 if(active&&!moving)underprint(g,active,signal)
 g.globalCompositeOperation=global?'source-over':'lighter'
 for(const l of lanes){
   if(active===l||moving&&l.strength<(global?.49:.24))continue
   const n=l.strength
   const off=l.leg>w*1.45
   const v=global?.52:off&&dense?.43:dense?.86:1
   const k=emphasis&&dense?.84:1
   const weight=(.46+1.92*n*n)*(dense?.85:1)
   const alpha=v*k*(dense?.133+.52*n:.28+n*.39)
   path(g,l)
   if(!moving&&(n>.22||!dense)){
     line(g,ink.glow,weight*5,alpha*.057)
     line(g,ink.rim,weight*2.6,alpha*.14)
   }
   line(g,ink.rim,weight+.2,alpha)
   if(moving)continue
   if(n>.53||!dense){
     path(g,l,3.4+n*5)
     line(g,ink.pale,.63,alpha*.54)
     path(g,l,-2-n*5)
     line(g,ink.rim,.77,alpha*.61)
   }
   if(!global&&n>.79&&l.leg<1500)drawBeads(g,l,ink,5)
 }
 g.globalCompositeOperation='lighter'
 if(!moving){
  const marked=new Set<string>()
  for(const l of lanes){
    if(l===active)continue
    const r=l.row
    const point=(id:string,x:number,y:number)=>{
       if(x<-12||x>w+12||y<-12||y>h+12||marked.has(id))return
       marked.add(id);drawArrival(g,x,y,ink,l.strength*(global?.51:1))
    }
    if(global||r.dir==='in')point(r.from,l.sx,l.sy)
    if(global||r.dir==='out')point(r.to,l.tx,l.ty)
  }
 }
 if(active&&active.leg>1){
   const l=active,n=l.strength
   const hi=clamp(l.leg/190,.45,1.25)
   path(g,l)
   line(g,signal.glow,32*hi,.042)
   line(g,signal.glow,16*hi,.104)
   line(g,signal.rim,7*hi,.217)
   line(g,signal.rim,(1.43+1.3*n)*hi,.65)
   line(g,signal.tip,hi*.84,.86)
   if(!moving){
     for(const shift of [-13.5,-6.5,5.5,13]){
       path(g,l,shift*hi)
       line(g,signal.pale,.67,.29-Math.abs(shift)*.015)
     }
     drawBeads(g,l,signal,11*hi)
   }
 }
 if(a.scope!=='network'){
    const [x,y]=project(merc(home[a.scope]),f,c)
    light(g,x,y,98*zoom,ink.glow,.39)
 }
 g.globalAlpha=1;g.globalCompositeOperation='source-over'
}
export function stems(g:C,labels:Label[],kind:Family){
 g.globalAlpha=1
 for(const label of labels){
   const {x,y,left,top,width,height,role}=label
   const lx=clamp(x,left+5,left+width-5),ly=clamp(y,top+2,top+height-2)
   if(role==='town'&&Math.hypot(lx-x,ly-y)<12)continue
   if(role==='peer'){
     g.globalCompositeOperation='source-over'
     g.globalAlpha=1
     ellipse(g,x,y,5,4.2,'#143b40')
     ellipse(g,x,y,4.6,3.8,'#fae6ba',1.6)
     ellipse(g,x,y,8,6.4,'#f6d69f75',.9)
   }
   const ink=role==='head'?color(kind,true):palette[kind]
   g.beginPath();g.moveTo(x,y);g.lineTo(lx,ly)
   line(g,role==='peer'?'#eddab3':ink.pale,role==='town'?.7:1,role==='town'?.53:.9)
 }
 g.globalAlpha=1
}
function signalDisc(g:C,x:number,y:number,t:number,ink:Ink,r:number,phase:number,detail=false){
 const pulse=(t*.00056+phase)%1
 if(detail)station(g,x,y,t,ink,r,phase>0)
 g.globalCompositeOperation='lighter'
 light(g,x,y,r*5,ink.glow,.41)
 blend(g,.51*(1-pulse))
 ellipse(g,x,y,(1+pulse*1.55)*r,(1+pulse*1.55)*r*.67,ink.pale,1.25)
 g.globalAlpha=.86
 ellipse(g,x,y,r,r*.67,ink.spark,1.2)
 ellipse(g,x,y,r*1.24,r*.83,ink.spark+'72',.65)
 g.beginPath();g.ellipse(x,y,r*1.42,r*.95,0,t*.00087,t*.00087+pi*.58);line(g,ink.tip,1.4,.72)
 light(g,x,y,15,ink.rim,.98)
 g.globalAlpha=1
 ellipse(g,x,y,4.2,3.6,ink.tip)
 g.globalCompositeOperation='source-over'
}
/** A moving filament is drawn along the curve itself. The tail attenuates
 * gradually and follows the same path even on a steep vertical route. */
function filament(g:C,l:Lane,t:number,ink:Ink,intensity:number,hero:boolean,fast:boolean){
 const length=hero?clamp(l.span*.27,15,104):clamp(l.span*.145,7,65)
 const duration=clamp(length/l.span,.005,.34)
 const n=hero?13:fast?3:6
 const radius=hero?2.65:1.18+l.strength*.65
 for(let i=0;i<n;i++){
   const t0=t-duration*(1-i/n),t1=t-duration*(1-(i+1)/n)
   if(t1<0||t0>1)continue
   const [x,y]=routePosition(l,clamp(t0))
   const [x1,y1]=routePosition(l,clamp(t1))
   const k=(i+1)/n
   g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1)
   line(g,ink.spark,radius*(.28+k*.92),intensity*k*k*.83)
 }
 if(t>1||t<0)return
 const [x,y]=routePosition(l,t)
 const strength=clamp(Math.sin(pi*t)*6,.25,1)*intensity
 light(g,x,y,radius*(hero?8:6),ink.glow,Math.min(1,strength*1.15))
 if(!fast)light(g,x,y,radius*2.6,ink.pale,strength)
 blend(g,strength)
 ellipse(g,x,y,radius,radius*.89,ink.tip)
 if(hero){
   const a=t*pi
   for(let j=-1;j<=1;j+=2){
     const s=clamp(t-.023*(j+1.5))
     const [x1,y1]=routePosition(l,s)
     const offset=Math.sin(a)*j*6
     blend(g,.88);ellipse(g,x1+offset*.29,y1+offset,1.15,1.15,ink.pale)
   }
 }
}
export function animate(g:C,f:Frame,c:Camera,a:Aim,lanes:Lane[],t:number,picked?:Link,moving=false){
 g.clearRect(0,0,f.w,f.h)
 g.globalCompositeOperation='lighter'
 const global=a.scope==='network'
 const dense=global||lanes.length>70
 const ink=palette[a.kind],sel=color(a.kind,true)
 let active:Lane|undefined
 for(const l of lanes){
   if(l.row.id===picked?.id){active=l;continue}
   const n=l.strength
   if(moving&&n<.64||global&&(n<.36&&l.phase>.20||l.phase>.85))continue
   const count=dense?1:n>.51&&l.leg>360?2:1
   const cycle=clamp(l.span*3.2+1610,1660,7200)/(1+.14*n)
   for(let j=0;j<count;j++){
     const k=((t/cycle+l.phase+j/count)%1)*1.074
     const [x,y]=routePosition(l,k)
     if(x<-65||x>f.w+65||y<-54||y>f.h+72)continue
     const intensity=(global?.35:dense?.79:.96)*(.33+.75*n)
     filament(g,l,k,ink,intensity,false,dense)
   }
 }
 if(active){
   if(!moving)silk(g,active,sel,t)
   const lap=clamp(active.span*3+1340,1820,4400)
   const k=(t/lap)%1
   filament(g,active,k,sel,1,true,false)
   if(active.span>332)filament(g,active,(k+.46)%1,sel,.85,true,false)
   const r=active.row.dir==='in'||global
   signalDisc(g,r?active.sx:active.tx,r?active.sy:active.ty,t,sel,12,.54,active.leg>68)
   if(global)signalDisc(g,active.tx,active.ty,t,ink,13,.07,active.leg>68)
 }
 if(a.scope!=='network'){
   const [x,y]=project(merc(home[a.scope]),f,c)
   signalDisc(g,x,y,t,ink,15,0,(active?.leg??0)>68)
 }
 g.globalCompositeOperation='source-over';g.globalAlpha=1
}
