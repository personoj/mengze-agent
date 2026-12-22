import { CatmullRomCurve3,Vector3 } from 'three'
import { Solid } from './solid.ts'
import { truck,shades } from './industry.ts'
import { boat } from './crossing.ts'
import { onLane,onQuay } from './lanes.ts'
import { bridgeZ,breadth,river,streetJunction,street } from './plan.ts'
import { sweep,pigment } from './paper-renderer.ts'
import type { View } from './paper-renderer.ts'
import { seed } from '../model/bank.ts'

/**
 * Keep the expensive terrain, shade and buildings at rest. Only moving models
 * are rasterized each frame, against the exact height buffer of the town.
 * The same animation and bridge occlusion work on GPU and software desktops.
 */
export type Pose={angle:number,pitch:number,centerX:number,centerZ:number,span:number,w:number,h:number}
type Position={x:number,y:number,z:number,yaw:number,pitch:number}
type Travel=(t:number)=>Position
type Sprite={body:ReturnType<typeof geometry>,path:Travel,water:boolean}
const tau=Math.PI*2
const bridgeX=river(bridgeZ)
const ramp=(x:number)=>Math.max(0,Math.min(1,(breadth(bridgeZ)+.32+4.3-Math.abs(bridgeX-x))/4.3))*2.32+.061
function causeway(east:boolean){
  const start=east?-1:1,end=east?1:-1
  const first=east?-15.65:17.2,last=east?17.2:-15.65
  const way:Vector3[]=[]
  const append=(p:{x:number,z:number})=>way.push(new Vector3(p.x,0,p.z))
  const enter=streetJunction(start,first),exit=streetJunction(end,last)
  for(let x=112;x>Math.abs(enter[0])+3;x-=5)append(onLane(start,first,start*x,end))
  append(onLane(start,first,enter[0]+start*2.8,end))
  append(onQuay(start,enter[1]+end*3.75,end))
  for(let z=enter[1]+end*5;end*(bridgeZ-z)>3;z+=end*3)append(onQuay(start,z,end))
  append(onQuay(start,bridgeZ-end*2.7,end))
  for(let i=-9;i<=9;i+=1.5)append({x:bridgeX+end*i,z:bridgeZ+end*1.03})
  append(onQuay(end,bridgeZ+end*3.48,end))
  for(let z=bridgeZ+end*6;end*(exit[1]-z)>4;z+=3*end)append(onQuay(end,z,end))
  append(onQuay(end,exit[1]-end*3.4,end))
  append(onLane(end,last,exit[0]+end*3.98,end))
  for(let x=Math.abs(exit[0])+8;x<115;x+=5)append(onLane(end,last,end*x,end))
  const path=new CatmullRomCurve3(way,false)
  path.arcLengthDivisions=1300
  const len=path.getLength()
  const at=(s:number)=>{
    const p=path.getPointAt(Math.min(.9999,Math.max(0,s)))
    p.y=Math.abs(p.z-bridgeZ)<4.5?ramp(p.x):.029
    return p
  }
  return (offset:number,velocity:number)=>(seconds:number):Position=>{
    const t=(offset+seconds*velocity/len)%1
    const p=at(t),a=at(t-1.25/len),b=at(t+1.25/len)
    return {x:p.x,y:Math.max(p.y,(a.y+b.y)/2),z:p.z,yaw:Math.atan2(b.x-a.x,b.z-a.z),pitch:Math.atan2(b.y-a.y,2.5)}
  }
}
function bank(side:-1|1,dir:1|-1,offset:number,speed:number,outer=false):Travel{
  return seconds=>{
    const z=dir*((seconds*speed+offset+130)%260-130)
    if(outer){
      const x=street(side,z)-dir*.86
      return {x,y:.03,z,yaw:Math.atan2((street(side,z+1)-street(side,z-1))*dir,dir*2),pitch:0}
    }
    return {...onQuay(side,z,dir),y:.03,pitch:0}
  }
}
function sail(dir:-1|1,speed:number,offset:number):Travel{
 return seconds=>{
   const z=dir*((seconds*speed+offset+100)%200-100)
   return {x:river(z)-dir*1.77,z,y:.017*Math.sin(seconds*2.75),yaw:Math.atan2(dir*(river(z+1.4)-river(z-1.4)),dir*2.8),pitch:.009*Math.cos(seconds*2.6)}
 }
}
function sedan(s:Solid,tone:string){
 const {glass,iron,fog}=shades
 s.block(0,0,1.08,2.48,.23,.46,tone)
 s.block(0,-.19,.96,1.52,.67,.38,glass)
 s.block(0,-.15,1,1.11,1,.08,tone)
 for(const k of [-1,1]){
  s.block(k*.46,-.2,.076,.12,.72,.31,tone)
  for(const z of [-.78,.78]){
   s.block(k*.5,z,.16,.45,.025,.47,iron)
   s.block(k*.594,z,.03,.23,.14,.22,fog)
  }
  s.block(k*.35,1.256,.23,.04,.375,.13,'#ffecbb')
  s.block(k*.35,-1.251,.22,.04,.375,.135,'#d36145')
 }
}
function geometry(kind:'barge'|'truck'|'car',color:string){
 const solid=new Solid(4821)
 if(kind==='barge')boat(solid,0,color,true)
 else if(kind==='truck')truck(solid,0,0,0,color,true)
 else sedan(solid,color)
 const mesh=solid.mesh(),geo=mesh.geometry
 const points=geo.getAttribute('position').array as Float32Array
 const normals=geo.getAttribute('normal').array as Float32Array
 const colors=geo.getAttribute('color').array as Float32Array
 const world=new Float32Array(points.length)
 const front=new Uint32Array(points.length/9),back=new Uint32Array(front.length)
 const radius=kind==='barge'?5.45:kind==='truck'?2.85:2.22
 geo.dispose();mesh.material.dispose()
 return {points,normals,colors,front,back,world,radius}
}
function buildTraffic(){
 const actors:Sprite[]=[]
 const east=causeway(true),west=causeway(false)
 const add=(kind:'barge'|'truck'|'car',tone:string,path:Travel)=>actors.push({body:geometry(kind,tone),water:kind==='barge',path})
 add('truck','#e99e30',east(.486,5.9));add('car','#a3492b',east(.696,5.9))
 add('truck','#287867',east(.233,5.9));add('car','#f9f3da',east(.938,5.9))
 add('car','#447f90',west(.358,5.3));add('truck','#cc5b2c',west(.593,5.3))
 add('car','#f8f2dd',west(.82,5.3));add('car','#284f55',west(.085,5.3))
 add('truck','#d2a751',bank(-1,1,-54,4.9,true))
 add('car','#fcf4de',bank(-1,-1,-11,6.1,true))
 add('car','#743e2e',bank(1,1,-36,5.6,true))
 add('truck','#528391',bank(1,-1,7,5.98,true))
 add('truck','#277564',bank(1,-1,-39,4.6))
 add('car','#f9f4dc',bank(-1,1,18,5.2))
 add('car','#345560',bank(-1,-1,46,5.6))
 add('car','#d28536',bank(1,1,-38,5.35))
 for(const x of [-29,47,-91])add('barge',x>0?'#a95631':'#276858',sail(1,1.75,x))
 for(const x of [-24,57,-93])add('barge',x>0?'#335953':'#c56c35',sail(-1,1.59,x))
 return actors
}
const actorsSeed=seed(3789)
const glints=Array.from({length:210},()=>[actorsSeed()*162-81,actorsSeed()*9.1-4.55,actorsSeed()*6.28,actorsSeed()*.58+.18])
function camera(p:Pose,w:number,h:number){
 const scale=w/p.span,sin=Math.sin(p.pitch),cos=Math.cos(p.pitch),ca=Math.cos(p.angle),sa=Math.sin(p.angle)
 return {ax:ca*scale,bx:0,cx:-sa*scale,ay:sa*sin*scale,by:-cos*scale,cy:ca*sin*scale,
   x:(w-1)*.5-scale*(p.centerX*ca-p.centerZ*sa),y:(h-1)*.5-scale*sin*(p.centerX*sa+p.centerZ*ca)}
}
function project(v:View,x:number,y:number,z:number):[number,number]{
 return [v.x+v.ax*x+v.bx*y+v.cx*z,v.y+v.ay*x+v.by*y+v.cy*z]
}
function transform(body:Sprite['body'],p:Position){
 const {world,points,normals,front,back,colors}=body
 const co=Math.cos(p.yaw),si=Math.sin(p.yaw),cp=Math.cos(p.pitch),sp=Math.sin(p.pitch)
 for(let i=0;i<points.length;i+=3){
   const x=points[i],y=points[i+1],z=points[i+2],f=z*cp-y*sp
   world[i]=p.x+x*co+f*si
   world[i+1]=p.y+z*sp+y*cp
   world[i+2]=p.z-x*si+f*co
   if(i%9)continue
   const t=i/9
   const n=normals[i+2]*cp-normals[i+1]*sp
   const nx=normals[i]*co+n*si,ny=normals[i+1]*cp+normals[i+2]*sp,nz=-normals[i]*si+n*co
   const r=colors[i],g=colors[i+1],b=colors[i+2]
   front[t]=pigment(nx,ny,nz,r,g,b)|0xff000000
   back[t]=pigment(-nx,-ny,-nz,r,g,b)|0xff000000
 }
}
export function townLife(canvas:HTMLCanvasElement,town:Float32Array){
 const traffic=buildTraffic()
 const ctx=canvas.getContext('2d')!
 const sprite=document.createElement('canvas')
 const draw=sprite.getContext('2d')!
 let depth=new Float32Array(0),scratch=new Float32Array(0)
 let image:ImageData,tint:Uint32Array
 let view:View,scale=1,dead=false,visible=true,paused=false,rotating=false,elapsed=0
 let raf=0,last=0,w=0,h=0
 const mq=matchMedia('(prefers-reduced-motion: reduce)')
 function isClear(x:number,y:number,height=.05){
   return x>=0&&y>=0&&x<w-1&&y<h-1&&depth[Math.round(y)*w+Math.round(x)]<height
 }
 function wake(p:Position,t:number){
   const co=Math.cos(p.yaw),si=Math.sin(p.yaw)
   ctx.lineWidth=Math.max(1,scale*.064);ctx.lineCap='round'
   for(let i=0;i<30;i++){
     const s=(i%2?1:-1),n=(i*.213+t*1.64)%6.8,d=(1.05+n*.36+.22*Math.sin(i*11+t))*s
     const x=p.x+d*co-(n+2.75)*si,z=p.z-d*si-(n+2.75)*co
     const a=project(view,x,.028,z),b=project(view,x-.34*si,.028,z-.34*co)
     if(!isClear(a[0],a[1]))continue
     ctx.strokeStyle='rgba(242,255,229,'+(.76*(1-n/7))+')'
     ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()
   }
 }
 function frame(actor:Sprite,t:number){
   const p=actor.path(t),body=actor.body
   const [x,y]=project(view,p.x,p.y,p.z)
   const half=Math.ceil(body.radius*scale)
   if(x < -half||x>w+half||y< -half||y>h+half)return
   if(actor.water)wake(p,t)
   if(isClear(x,y,p.y+.4)){
     ctx.fillStyle=actor.water?'#15372f62':'rgba(18,40,30,.36)'
     ctx.save()
     ctx.translate(x+scale*.32,y+scale*.08)
     ctx.beginPath()
     const size=actor.water?3.4:1.83
     for(let i=0;i<=12;i++){
        const a=i*tau/12
        const dx=Math.cos(a)*(actor.water?1.2:.89),dz=Math.sin(a)*size
        const X=dx*Math.cos(p.yaw)+dz*Math.sin(p.yaw),Z=dz*Math.cos(p.yaw)-dx*Math.sin(p.yaw)
        ctx.lineTo(view.ax*X+view.cx*Z,view.ay*X+view.cy*Z)
     }
     ctx.closePath();ctx.fill();ctx.restore()
   }
   const left=Math.max(0,Math.floor(x)-half),top=Math.max(0,Math.floor(y)-half)
   const W=Math.min(w-left,half*2+2),H=Math.min(h-top,half*2+2)
   if(!W||!H)return
   transform(body,p)
   for(let y=0;y<H;y++){
     const start=(top+y)*w+left
     scratch.set(depth.subarray(start,start+W),y*W)
   }
   tint.fill(0,0,W*H)
   sweep(W,H,scratch,body.world,{...view,x:view.x-left,y:view.y-top},tint,body.front,body.back)
   const portion=new ImageData(new Uint8ClampedArray(image.data.buffer,0,W*H*4),W,H)
   draw.putImageData(portion,0,0)
   ctx.drawImage(sprite,0,0,W,H,left,top,W,H)
 }
 function drawAll(t:number){
   if(!view||!w||!h||rotating||dead)return
   ctx.clearRect(0,0,w,h)
   ctx.strokeStyle='#edffdb';ctx.lineWidth=Math.max(1,scale*.057)
   for(const [z,d,phi,span] of glints){
     const wave=Math.sin(t*1.7+phi)
     if(wave<0)continue
     const cx=river(z)+d+Math.sin(t*.5+phi)*.16
     const [x,y]=project(view,cx,0,z)
     if(!isClear(x,y))continue
     ctx.globalAlpha=wave*wave*wave*.52
     ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(...project(view,cx+span,0,z+.02));ctx.stroke()
   }
   ctx.globalAlpha=1
   for(const actor of traffic)frame(actor,t)
 }
 function tick(now:number){
    if(dead||mq.matches||paused||rotating||!visible||document.hidden||!view)return
    raf=requestAnimationFrame(tick)
    const dt=now-last
    if(dt<1000/32)return
    elapsed+=Math.min(.1,dt/1000);last=now
    drawAll(elapsed)
 }
 function refresh(){
    cancelAnimationFrame(raf)
    last=performance.now()
    if(!dead)raf=requestAnimationFrame(tick)
 }
 const observer=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;refresh()})
 observer.observe(canvas)
 document.addEventListener('visibilitychange',refresh)
 mq.addEventListener('change',refresh)
 return {
   set(p:Pose,inMotion:boolean){
     if(inMotion){
       if(!rotating){rotating=true;ctx.clearRect(0,0,w,h);cancelAnimationFrame(raf)}
       return
     }
     rotating=false
     const ratio=Math.max(.9,Math.min(2,1990/p.w))
     w=Math.round(p.w*ratio);h=Math.round(p.h*ratio)
     canvas.width=w;canvas.height=h
     view=camera(p,w,h)
     scale=w/p.span
     if(depth.length<w*h)depth=new Float32Array(w*h)
     depth.fill(-.049)
     sweep(w,h,depth,town,view)
     const extent=Math.ceil(scale*12)+12
     if(!image||image.width<extent){
       sprite.width=sprite.height=extent
       image=draw.createImageData(extent,extent);tint=new Uint32Array(image.data.buffer)
       scratch=new Float32Array(extent*extent)
     }
     drawAll(elapsed)
     refresh()
   },
   pause(value:boolean){paused=value;refresh()},
   dispose(){dead=true;cancelAnimationFrame(raf);observer.disconnect();document.removeEventListener('visibilitychange',refresh);mq.removeEventListener('change',refresh)}
 }
}

