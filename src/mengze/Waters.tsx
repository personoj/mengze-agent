import { memo, useEffect, useRef } from 'react'
import { Boxes } from 'lucide-react'
import { seed } from '../model/bank.ts'

// Artwork is optional in the source-only distribution.
const riverbank=import.meta.glob<string>('./riverbank.png',{eager:true,query:'?url',import:'default'})['./riverbank.png']

type C = CanvasRenderingContext2D
type P = [number,number]
const pi = Math.PI
const tau = 2 * pi
const clamp = (n:number)=>Math.min(1, Math.max(0,n))
function paint(c:C,d:string,fill?:string|CanvasGradient,stroke?:string,width=1) {
  const path=new Path2D(d)
  if(fill){c.fillStyle=fill;c.fill(path)}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke(path)}
}
function dot(c:C,x:number,y:number,r:number,color:string,ry=r){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,r,ry,0,0,tau);c.fill()
}
function line(c:C,x:number,y:number,z:number,t:number,color:string,width=1){
  c.beginPath();c.moveTo(x,y);c.lineTo(z,t);c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function fill(c:C,x:number,y:number,w:number,h:number,colors:string[]){
 const f=c.createLinearGradient(x,y,x+w,y+h)
 colors.forEach((v,i)=>f.addColorStop(i/(colors.length-1),v))
 return f
}

// Project the shoulder, elbow, wrist and individual primaries from a banked
// wing into a low, three-quarter view. The wrist lags behind the elbow.

function wing(c:C,t:number,side:number,glide:number) {
 const near=side>0
 const angle=(phase:number,base:number,amplitude:number)=>{
   const beat=.11+amplitude*Math.sin(t-phase)
   return beat*(1-glide)+glide*(base+.048*Math.sin(t*.32+phase))
 }
 const shoulder=angle(0,.23,.98)
 const forearm=angle(.46,.14,1.09)
 const fingers=angle(.97,.26,.96)
 const sweep=clamp(-Math.cos(t-.42))*(1-glide)
 const bank=.27*side
 const extend=(a:P,n:number,bend:number,sag:number):P=>[
    a[0]+(.48*side)*Math.cos(bend)*n+sag,
    a[1]+(bank*Math.cos(bend)-Math.sin(bend))*n
 ]
 const base:P=[0,near?-2:-4]
 const E=extend(base,26,shoulder,-4-4*sweep)
 const W=extend(E,27,forearm,7-sweep*4)
 const H=extend(W,13,fingers,1)
 const winglet=extend(H,17,fingers+.11,1)
 const shade=near?'#c9baa3':'#a8b4aa'
 const top=near?'#fffef1':'#f5f5e8'
 const trailing=(n:number):P=>[n===0?-22:n===1?E[0]-26:W[0]-27,n===0?3:n===1?E[1]+6:W[1]+5]
 const [x,y]=E,[u,v]=W,[hx,hy]=H
 const [t0,t1]=trailing(0),[t2,t3]=trailing(1),[t4,t5]=trailing(2)
 const cast=fill(c,-8,base[1],u+12,v||1,near?['#ecdfcb','#fffdf3','#fffef6']:['#d4d3c6','#eeecda','#fffdf1'])
 c.save()
 c.lineJoin='round';c.lineCap='round'
 // The underside, lesser coverts and primary feathers share the same joint
 // outlines. The visible fan is continuous even through the bottom stroke.
 c.beginPath();c.moveTo(...base)
 c.bezierCurveTo(x*.52+2,y*.4-3,x-5,y-3,x,y-2)
 c.quadraticCurveTo(u+3,v-3,hx,hy)
 c.lineTo(...winglet)
 c.quadraticCurveTo((hx+t4)/2,(hy+t5)/2,t4,t5)
 c.quadraticCurveTo(t2-4,t3+5,t0,t1)
 c.closePath();c.fillStyle=cast;c.fill()
 const primaries:P[]=[]
 const roots:P[]=[]
 for(let i=0;i<=11;i++){
    const f=i/11
    const fan=Math.sin(f*pi*.94)
    const joint:P=[u+1-f*15,v+f*3]
    const length=28.8*(1-.87*f*f)+fan*3.4
    const p=extend(joint,length,fingers+.25-.26*f,-f*15+1.7-1.9*sweep)
    p[1]+=f*2.4
    roots.push(joint);primaries.push(p)
 }
 c.beginPath();c.moveTo(u+3,v)
 primaries.forEach(([x,y],i)=>{
   const r=roots[i]
   c.lineTo(x*.86+r[0]*.14,y*.86+r[1]*.14)
 })
 c.lineTo(t4,t5);c.lineTo(u-16,v+3);c.closePath();c.fillStyle=top;c.fill()
 for(let i=11;i>=0;i--){
    const [ax,ay]=roots[i],[bx,by]=primaries[i]
    const n=Math.max(1,Math.hypot(by-ay,bx-ax))
    const px=-(by-ay)/n,py=(bx-ax)/n
    const k=1.8+.8*Math.sin(i/11*pi)
    const a=ax+(bx-ax)*.56,b=ay+(by-ay)*.56
    c.beginPath();c.moveTo(ax-3.5,ay+2)
    c.quadraticCurveTo(a+px*k-1,b+py*k,bx-.6,by)
    c.quadraticCurveTo(bx+px*.55,by+py*.55,bx+.6,by)
    c.quadraticCurveTo(a-px*k-1,b-py*k,ax+3.7,ay-1.5)
    c.closePath()
    c.fillStyle=near?'#fffef6':'#fbfaed'
    c.fill();c.strokeStyle=near?'#c9b89a9e':'#adac9390';c.lineWidth=.62;c.stroke()
 }
 // Smooth folded contour masks every feather root rather than a separate fan.
 c.beginPath();c.moveTo(3,-3.4)
 c.bezierCurveTo(x*.54+4,y*.53-1,x+1,y-3,x+3,y-2)
 c.quadraticCurveTo(u+3,v-5,hx+1,hy)
 c.quadraticCurveTo(u-8,v+3,t4,t5)
 c.quadraticCurveTo(t2-2,t3+4,t0,t1)
 c.quadraticCurveTo(-10,1,3,-3.4)
 c.fillStyle=cast;c.fill();c.strokeStyle=shade+'a8';c.lineWidth=.76;c.stroke()
 for(let i=0;i<13;i++){
    const f=i/13,q=1-f
    const ex=q*q*-14+2*q*f*(t2-3)+f*f*t4
    const ey=q*q*3+2*q*f*(t3+3)+f*f*t5
    const sx=q*q*1+2*q*f*x+f*f*u
    const sy=q*q*-3+2*q*f*y+f*f*v
    c.beginPath();c.moveTo(sx*.62+ex*.38,sy*.62+ey*.38)
    c.quadraticCurveTo(.86*ex+.14*sx-2,.86*ey+.14*sy,ex,ey)
    c.strokeStyle=shade+'94';c.lineWidth=.63;c.stroke()
 }
 c.beginPath();c.moveTo(1,-3)
 c.quadraticCurveTo(x+2,y-2,u-2,v-1)
 c.strokeStyle=top;c.lineWidth=1.4;c.stroke()
 c.restore()
}
function egret(c:C,x:number,y:number,t:number,size:number) {
 c.save()
 const glide=clamp((Math.sin(t*1.17-1.5)-.17)*2.4)
 const phase=t*6.64+1.79+.24*Math.sin(t*1.8)
 c.translate(x,y+2.1*Math.sin(phase-.6)*(1-glide))
 c.scale(size,size)
 c.rotate(-.096+Math.cos(t*.62)*.056)
 c.lineJoin='round'
 c.lineCap='round'
 paint(c,'M-15 3L-42 12L-67 22L-73 22M-15 3L-44 11L-64 20L-70 19',undefined,'#213f3b',1.65)
 paint(c,'M-43 12L-58 21L-64 22M-66 22L-72 24',undefined,'#455646',.8)
 wing(c,phase,-1,glide)
 const pearl=fill(c,-2,-10,0,20,['#fffef2','#fffefb','#dfddc7'])
 paint(c,'M-20 -3 Q-34 -3 -43 2L-38 3L-44 5 Q-32 8 -22 6 Q0 11 18 4 C24 1 16 -9 24 -12 Q29 -15 33 -11 L40 -12 Q33 -24 20 -17 C8 -12 19 -4 12 -4 Q-3 -11 -20 -3Z',pearl,'#a492713f',.8)
 paint(c,'M32 -15L58 -9L33 -11Z','#d99e48','#775b2b',.55)
 line(c,34,-13,57,-9,'#473a29',.85)
 dot(c,29,-14.4,1.75,'#e7b446');dot(c,29,-14.4,.86,'#1d3b3f')
 wing(c,phase,1,glide)
 paint(c,'M-34 3 Q-13 -7 6 -3 Q-14 3 -34 3','#fffdf1')
 c.restore()
}

function vessel(c:C){
 paint(c,'M-78 -22L38 -18 Q68 -23 83 -15L72 -4Q65 1 51 1L-67 -4Z','#293d3a')
 paint(c,'M-76 -18L45 -13L81 -15L75 -7L56 -4L-72 -8Z',fill(c,0,-19,0,17,['#e78434','#c95421','#8d381d']))
 paint(c,'M-77 -22 L-62 -31 L59 -25 L83 -15 L49 -12Z','#edb66b','#9b491a',1.1)
 paint(c,'M-75 -20L53 -12L81 -15M-65 -6L56 -1L72 -4',undefined,'#ebc378',1.1)
 paint(c,'M-42 -25 L-19 -34L46 -30L62 -20L49 -16L-42 -22Z','#175952','#10463e',1)
 paint(c,'M-38 -26 L-18 -35L45 -31L30 -23Z','#3d9383')
 paint(c,'M30 -23L45 -31L63 -20L52 -16Z','#277367')
 for(let i=0;i<11;i++)line(c,-38+i*6.6,-25+i*.38,-19+i*6.6,-34+i*.4,'#e6df9e96',1)
 paint(c,'M-67 -20L-68 -43L-39 -42L-39 -20Z','#f9e9c6','#d0a068',1)
 paint(c,'M-39 -21L-39 -42L-30 -47L-31 -26Z','#cfbb90')
 paint(c,'M-72 -43L-61 -50L-29 -48L-38 -41Z','#fff2d5','#91491c',1)
 for(let i=0;i<4;i++)paint(c,`M${-65+i*6} -40h4v5h-4Z`,'#224442')
 for(let i=0;i<2;i++)paint(c,`M${-37+i*3} ${-41-i*1.6}h2v5h-2Z`,'#26433b')
 paint(c,'M-68 -30H-39L-31 -34M-65 -45H-39L-34 -47',undefined,'#c36933',2)
 line(c,-52,-47,-52,-61,'#523b2a',1.4)
 paint(c,'M-52 -59L-62 -57L-52 -55Z','#b7401f')
 line(c,69,-18,68,-42,'#46352c',1.1)
 dot(c,68,-43,1.4,'#ffdc7d')
 paint(c,'M-73 -30L-71 -21L54 -12L79 -17M59 -14L56 -21L77 -24L78 -17',undefined,'#fff2b4',1)
 for(let i=0;i<9;i++){
  const x=-69+i*16
  line(c,x,-20+i*.75,x,-24+i*.75,'#faf2d6',.75)
  if(i!==5){dot(c,x,-15+i*.9,2.45,'#2e362a');dot(c,x,-15+i*.9,1.15,'#de7c35')}
 }
}
let reflected:HTMLCanvasElement|undefined
function waterline(c:C,t:number){
 if(!reflected){
   reflected=document.createElement('canvas')
   reflected.width=544;reflected.height=204
   const m=reflected.getContext('2d')!
   m.scale(3,3);m.translate(89,65);vessel(m)
 }
 c.save()
 for(let k=0;k<29;k++){
   const d=k*1.22
   const x=Math.sin(d*.81+t*2.1)*2.5+Math.cos(d*.37+t*2.5)*1.9
   c.globalAlpha=(.26-.0082*k)*(.81+.17*Math.sin(1.1*t+k))
   c.drawImage(reflected,0,Math.floor(185-d*4.7),544,7,-89+x,d,181,1.43)
 }
 c.restore()
}
function barge(c:C,x:number,y:number,turn:number,scale:number,t:number) {
 c.save();c.translate(x,y);c.rotate(turn);c.scale(scale,scale)
 c.lineCap='round'
 for(let i=0;i<22;i++){
  const off=(i%2?1:-1)*(i+2)/24
  const span=285+77*Math.cos(i*13.5+t*.2)
  c.strokeStyle=`rgba(255,255,240,${.23+(i%5)/12})`
  c.lineWidth=.63+((i*13)%7)*.23
  c.setLineDash([14+i,3,16,4,8,6+i,31,6])
  c.lineDashOffset=-t*22+i*12
  c.beginPath()
  c.moveTo(-50,off*4)
  c.quadraticCurveTo(-124,off*19,-span,off*span*.16-span*.047)
  c.stroke()
 }
 c.setLineDash([])
 waterline(c,t)
 for(let i=0;i<12;i++)line(c,-78+i*12,4+Math.sin(t*2.4+i)*3, -61+i*12,3+Math.sin(t*2.4+i)*3,'#c6e6cdba',1.9)
 c.translate(0,.95*Math.sin(t*2));vessel(c)
 paint(c,'M-90 -3Q-69 -6 -55 -3T-4 1M42 2Q73 3 77 -6Q81 2 90 2',undefined,'#fffce6',2.3)
 for(const k of [-1,1])for(let i=0;i<3;i++){
   const off=(i*3+t*6)%9
   c.beginPath();c.moveTo(78-off*3,k*(2.7+off*.25));c.quadraticCurveTo(68-off*6,k*(7+off),14-off*8,k*(9+off*2));c.strokeStyle='rgba(255,255,238,'+(.8-off*.082)+')';c.lineWidth=1.8;c.stroke()
 }
 for(let i=0;i<26;i++)dot(c,-64-((i*12+t*13)%61),-4+Math.cos(i*31+t)*5,1.4,'#ffffe5d0',.72)
 c.restore()
}

function van(c:C,x:number,y:number,angle:number,reverse:boolean,factor=1){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(reverse?-factor:factor,factor)
 dot(c,0,0,21,'#26473766',2.6)
 paint(c,'M-17 -12H6V-2H-17Z',reverse?'#1f645e':'#c76927','#614a2d',.6)
 paint(c,'M-17 -12L-13 -16H10L6 -12Z','#fff0cd')
 paint(c,'M6 -12L10 -16V-6L6 -3Z','#95ad9e')
 paint(c,'M-14 -10H3M-14 -7H1',undefined,'#f5e9c1b8',.75)
 paint(c,'M7 -10H13L17 -6V-2H7Z',reverse?'#e99645':'#f2e6c2')
 paint(c,'M7 -10L10 -13H16L13 -10Z','#fff6dc')
 paint(c,'M13 -10L16 -13L20 -8L17 -5Z M9 -9H12L14 -6H9Z','#335d5f')
 paint(c,'M17 -5L20 -8V-5L17 -2Z','#a57a44')
 for(const p of [-13,-9,12]){dot(c,p,-1.7,2.2,'#23312c');dot(c,p,-1.7,.99,'#d6d6b8')}
 c.restore()
}
const rand=seed(732)
const ripples=[[820,413,85,22],[818,505,180,61],[1037,544,113,42],[1250,537,87,27],[1071,612,142,40],[1169,338,42,12],[1460,554,73,20],[1290,290,60,10]].flatMap(([x,y,w,h])=>
  Array.from({length:25},()=>[x+w*(rand()*2-1),y+h*(rand()*2-1),1+rand()**2*17,rand()*tau,rand()*2+.6]))

const riverBed=new Path2D('M580 420Q716 387 835 365L1093 326Q1240 307 1320 288L1253 262L1271 250Q1480 273 1330 317L1188 346Q983 368 931 421Q915 443 1030 460L1351 505L1363 511L1361 555L1388 557L1393 505L1467 524L1460 573L1505 574L1509 534L1615 563L1574 600L1364 601L1232 649L1115 686L800 719L540 656Z')
const layers=Array.from({length:490},(_,i)=>({
 x:640+rand()*927, y:263+rand()*366, hue:i%7, shift:rand()*tau, length:3+rand()**2*42,thickness:.6+rand()*1.7
}))
const glimmers=Array.from({length:122},()=>[1210+(rand()-.5)*312,491+rand()*107,rand()*tau,rand()*22+3])
function movingWater(c:C,t:number){
 c.save();c.clip(riverBed)
 for(const {x,y,hue,shift,length,thickness} of layers){
   const tide=t*(.83+.004*(y-307))+shift
   const u=x+5.2*Math.sin(tide*.72+shift)
   const v=y+1.9*Math.cos(shift+tide)
   const n=clamp(.5+.4*Math.sin(u*.046+t*1.14- y*.122)+.3*Math.sin(u*.016+t*1.79+v*.068))
   if(n<.17)continue
   c.globalAlpha=n*n*(hue<4?.58:.24)
   line(c,u,v,u+length*n,v+.72*Math.sin(shift+t),hue<4?'#ffffef':hue===6?'#267958':'#518a79',thickness)
 }
 for(const [x,y,p,length] of glimmers){
    const d=.5+.5*Math.cos(t*2.46+p)
    const u=x+5*Math.sin(t*1.15+p*2)
    c.globalAlpha=.14+.43*d*d
    line(c,u,y,u+length*d,y+Math.sin(t+p),x>1226&&x<1334?'#ffe190':'#cbfbe2',1+d*.49)
 }
 c.restore()
}
// Hot highlights along the roof glazing follow the same sun as the water.
function highlights(c:C,t:number){
 c.save()
 for(let i=0;i<10;i++){
   const x=1485+i*20.7,y=329+i*2.23
   const light=clamp((Math.sin(t*.62-i*.4)-.77)*4.3)
   if(light<=0)continue
   c.globalAlpha=.78*light
   const grd=c.createRadialGradient(x,y,1,x,y,15)
   grd.addColorStop(0,'#fffcda');grd.addColorStop(1,'#fffcd400')
   c.fillStyle=grd;c.fillRect(x-16,y-16,32,32)
   line(c,x-6,y+1.5,x+6,y-2.3,'#fff9ee',1.7)
 }
 c.restore()
}
function draw(c:C,t:number){
  c.lineCap='round';c.lineJoin='round'
  movingWater(c,t);highlights(c,t)
  for(const [x,y,l,phi,pace] of ripples){
    const light=.08+.86*Math.pow(.5+.5*Math.sin(t*pace+phi),3)
    const dx=5*Math.cos(t*.9+phi+y)
    line(c,x+dx,y,x+dx+l,y+Math.sin(phi),`rgba(255,255,228,${light})`,1.4)
  }
  c.save()
  c.clip(new Path2D('M492 360L920 449L1200 497L1400 530L1570 569L1427 603L1386 586L1338 596L1316 614L1264 649L1203 670L1100 688L1005 739H486Z'))
  const s=(.39+t/53)%1
  const sx=605+s*896,sy=424+s*302-113*s*s
  c.globalAlpha=clamp((s-.025)*7)*clamp((1-s)*10)
  barge(c,sx,sy,Math.atan((302-226*s)/896),.81+.55*s,t)
  c.restore()
  c.save()
  c.clip(new Path2D('M1310 413L1823 528L1822 584L1715 556L1600 519L1444 490L1310 456Z'))
  for(const [duration,offset,reverse,k] of [[21,4,0,1],[18,9,1,.86],[31,17,0,.71]]){
    const v=((t+offset)%duration)/duration*1.55
    const p=reverse?1.13-v:v-.1
    if(p<-.09||p>1.12)continue
    const x=1292+550*p,y=441+110*p+20*p**4-7*reverse
    van(c,x,y,Math.atan((110+80*p**3)/550),!!reverse,k)
  }
  c.restore()
  const reach=(t/48+.905)%1
  c.save()
  c.globalAlpha=clamp(reach*9)*clamp((1-reach)*6)*.8
  c.translate(1332-548*reach,290+136*reach);c.scale(-1,1)
  barge(c,0,0,.25,.19+.15*reach,t)
  c.restore()
  for(let i=0;i<2;i++){
    const u=(t/38+.35+i*.014)%1
    const x=578+u*873+(i?104:0),y=340-128*u+17*Math.sin(u*10+i*.75)+i*45
    c.save();c.globalAlpha=clamp((u-.04)*8)*clamp((1-u)*6)
    egret(c,x,y,t*(1-.08*i)+i*1.42,(i?.82:1.095)*(1+.12*Math.sin(u*pi)))
    c.restore()
  }
}

export const Waters=memo(function Waters({enter}:{enter:()=>void}){
 const ref=useRef<HTMLCanvasElement>(null)
 useEffect(()=>{
  const canvas=ref.current!,c=canvas.getContext('2d')!
  const mq=matchMedia('(prefers-reduced-motion: reduce)')
  let visible=true,raf=0,elapsed=0,last=0
  function frame(ms:number){
    if(!visible||document.hidden||mq.matches)return
    raf=requestAnimationFrame(frame)
    if(last&&ms-last<1000/40)return
    elapsed+=Math.min(.06,(ms-last)/1000)
    last=ms
    c.clearRect(0,0,2032,774)
    draw(c,elapsed)
  }
  function resume(){
    cancelAnimationFrame(raf)
    if(!mq.matches&&visible&&!document.hidden)raf=requestAnimationFrame(frame)
  }
  const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;resume()})
  io.observe(canvas)
  document.addEventListener('visibilitychange',resume)
  mq.addEventListener('change',resume)
  draw(c,0);resume()
  return()=>{cancelAnimationFrame(raf);io.disconnect();document.removeEventListener('visibilitychange',resume);mq.removeEventListener('change',resume)}
 },[])
 return <div className="mz-river">
   {riverbank&&<img src={riverbank} draggable="false" alt="晨光中的云梦水乡与产业园区" fetchPriority="high"/>}
   <div className="mz-mist"/><div className="mz-sunlight"/>
   <canvas width="2032" height="774" ref={ref} aria-hidden="true"/>
   <button type="button" className="mz-land" onClick={enter} onPointerEnter={()=>void import('./Park.tsx').catch(()=>{})} aria-label="探索产业园区"><Boxes size={16}/>探索园区<i/></button>
 </div>
})
