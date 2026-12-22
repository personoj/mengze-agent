import { useEffect, useRef } from 'react'
import type { CallSession } from '../audio.ts'
import { layer,line,spot,seed,tau,ink,paintBank } from './bank.ts'
import type { Ctx } from './bank.ts'

function egret(ctx:Ctx,x:number,y:number,s:number,t:number){
  ctx.save()
  ctx.translate(x,y);ctx.scale(s,s)
  const angle=Math.sin(t)*.88-.28
  const col='#fff3d9'
  ctx.lineCap='round'
  line(ctx,[-14,2,-6,.4,1,0],col,.61)
  line(ctx,[-16,1.2,-4,.1,3,-.1],col,.5)
  ctx.beginPath()
  ctx.moveTo(-7.2,.25);ctx.quadraticCurveTo(-2,-2.7,3,-.28);ctx.quadraticCurveTo(-2,2.6,-7.2,.25)
  ctx.fillStyle=col;ctx.fill()
  ctx.beginPath();ctx.moveTo(1,0)
  ctx.bezierCurveTo(6.5,1.1,1.4,-3.6,7,-2.8);ctx.strokeStyle=col;ctx.lineWidth=1.04;ctx.stroke()
  line(ctx,[7.1,-2.8,10.6,-2.35],'#e6aa62',.49)
  for(const d of [1,-1]){
    ctx.save();ctx.scale(1,(angle+.23*d)*(.9+d*.13))
    ctx.beginPath();ctx.moveTo(-5,0)
    ctx.bezierCurveTo(-9,3.7,-6,8,-13,12.9);ctx.bezierCurveTo(-4.5,9.4,2,7.8,1,0)
    ctx.fillStyle=d===1?col:'#d8d5af';ctx.fill()
    for(let k=0;k<6;k++)line(ctx,[-6,4,-11+k*.72,11.6-k*.55],col,.71)
    ctx.restore()
  }
  ctx.restore()
}
function boat(c:Ctx,x:number,y:number,t:number){
  c.save();c.translate(x,y+.38*Math.sin(t*1.57));c.scale(.68,.68)
  c.lineJoin='round'
  for(let j=0;j<3;j++){
    const d=(t*7+j*9)%26
    c.globalAlpha=1-d/26
    line(c,[-27-d*2,d*.22,10,d*.13,43+d*.5,d*.09],'#ffde98',.9)
    line(c,[-25-d*2.9,d*.29,4,0],'#efd699',.48)
  }
  c.globalAlpha=1
  line(c,[-38,-6,21,-4,41,-7,37,-2,31,.8,-27,.4,-34,-1.6],'#153d3f',1,true)
  ink(c,'#9b583b',-32,-3,62,1.4)
  line(c,[-37,-6,22,-5,41,-7],'#feb463',.79)
  ink(c,'#3c6160',-15,-10,39,4.4)
  line(c,[-16,-9,-10,-11,19,-11,24,-9.5],'#214445',1,true)
  for(let i=0;i<7;i++)line(c,[-14+i*5.5,-10,-14+i*5.5,-6],'#234744',.71)
  line(c,[-25,-6,-25,-14,-29,-16,-15,-16,-17,-14,-16,-6],'#204645',1,true)
  ink(c,'#e3b671',-25,-13.5,8,2.2);ink(c,'#33524d',-23,-13.5,.95,2.2)
  line(c,[-21.4,-16,-21.4,-23,-21.4,-20,-17,-20],'#173d3f',.79)
  line(c,[29,-6,29,-12],'#163c3e',.74)
  spot(c,29,-12,3.84,3.84,'#ffba66',.82);ink(c,'#ffec98',28.36,-12.9,1.51,1.51)
  c.restore()
}
export function VoiceLake({audio}:{audio:React.RefObject<CallSession|undefined>}){
  const canvas=useRef<HTMLCanvasElement>(null)
  useEffect(()=>{
    const el=canvas.current!
    const ctx=el.getContext('2d',{alpha:false})
    if(!ctx)return
    const c=ctx
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
    let handle=0,amp=0,last=-500,W=0,H=0,hy=0,sx=0,sy=0,den=1,compact=false
    let still:Ctx,front:Ctx
    const rand=seed(8236)
    const gems=Array.from({length:283},()=>{
      const y=.5+108*rand()**1.8
      return {x:(rand()-.5)*(.25+rand()*.95)*(30+y*1.45),y,w:1+rand()*(5+y*.06),a:rand()*tau,h:.36+rand()*.9,p:1+rand()*1.3}
    })
    const bands=new Float32Array(38)
    function scenery(){
      const rect=el.getBoundingClientRect()
      if(rect.width<1||rect.height<1)return
      den=Math.min(2.75,Math.max(1.65,window.devicePixelRatio))*rect.width/400
      W=el.width=Math.round(400*den)
      el.height=Math.round(rect.height*den*400/rect.width)
      H=el.height/den
      compact=H<328
      hy=H*(compact?.423:.515);sx=compact?292:202;sy=hy-(compact?32:62)
      still=layer(W,el.height);front=layer(W,el.height)
      still.scale(den,den);front.scale(den,den)
      paintBank(still,front,H,hy,sx,sy,compact)
      const noise=layer(196,196)
      const grain=noise.createImageData(196,196)
      for(let i=0;i<grain.data.length;i+=4){
        const value=rand()>.5?248:8
        grain.data[i]=grain.data[i+1]=grain.data[i+2]=value
        grain.data[i+3]=Math.round(rand()*11)
      }
      noise.putImageData(grain,0,0)
      front.save();front.resetTransform();front.fillStyle=front.createPattern(noise.canvas,'repeat')!
      front.fillRect(0,0,W,el.height);front.restore()
      last=-500
    }
    function wave(t:number){
      // A wave travels out from each syllable. Angular frequency varies along the bank.
      const mic=!!audio.current?.data.mic&&audio.current?.data.phase==='listening'
      const raw=audio.current?.energy()??0
      const v=Math.min(1,Math.sqrt(raw)*2.06)
      amp+=(v-amp)*(v>amp?.4:.19)
      bands.copyWithin(1,0,bands.length-1);bands[0]=amp
      const strength=reduced.matches?0:amp
      c.resetTransform()
      c.drawImage(still.canvas,0,0)
      c.scale(den,den)
      c.lineJoin='round'
      spot(c,sx,sy,44+strength*25,44+strength*25,'#fff4af',.12+strength*.28)
      if(!compact){
        const tx=139+t*5.7-5
        // Long arcs offstage without a visible jump at loop time.
        const bx=(tx+93)%621-93
        egret(c,bx,hy-75-5*Math.sin(t*.22),.9,t*4.8+.9)
        egret(c,bx-27,hy-56-9*Math.sin(t*.35),.61,t*5.75+1.92)
        egret(c,bx-46,hy-69-6*Math.sin(t*.26),.47,t*6.1)
      }
      c.save();c.translate(sx,hy)
      c.fillStyle='#ffe9a2'
      for(const d of gems){
        const br=Math.sin(t*d.p+d.a)
        c.globalAlpha=(.18+.78*Math.max(0,br))*(1-d.y/110)
        c.fillRect(d.x-d.w*.5+br*(.8+d.y*.033),d.y+Math.sin(t*.9+d.a)*.8,d.w*(1+strength),d.h)
      }
      c.globalAlpha=1
      if(!compact)boat(c,((92+t*2.3)%527)-254,20,t)
      c.translate(0,compact?22:51)
      c.globalCompositeOperation='screen'
      for(let i=0;i<15;i++){
        const p=(i-7)/7,opacity=1-Math.abs(p)*.78
        const stretch=compact?.6:1
        c.beginPath()
        for(let j=-175;j<=175;j+=2.5){
          const u=j/175,a=Math.abs(u),fall=Math.pow(1-a,1.15)
          const d=(a*30+.18*i),k=Math.floor(d)
          const level=reduced.matches?0:bands[k]+(bands[k+1]-bands[k])*(d-k)
          const f=Math.sin(u*11.5+t*2.3+p*1.4)+Math.sin(u*21-t*3+p)*.36
          const y=(p*10+f*(3+level*24)+Math.sin(t*1.4+p*1.6+u*8)*5)*stretch*fall
          c.lineTo(j,y)
        }
        c.globalAlpha=(.23+strength*.52)*opacity
        c.lineWidth=i===7?1.6:.69
        c.strokeStyle=mic?'#77e8e3':p>=.2?'#a1ece1':'#ffeda7';c.stroke()
      }
      c.restore()
      c.resetTransform();c.drawImage(front.canvas,0,0)
    }
    const start=performance.now()
    function draw(now:number){
      handle=requestAnimationFrame(draw)
      if(!still||document.hidden||now-last<(reduced.matches?1000:28))return
      last=now
      wave(reduced.matches?2:(now-start)*.001)
    }
    const observer=new ResizeObserver(scenery)
    observer.observe(el);handle=requestAnimationFrame(draw)
    return()=>{observer.disconnect();cancelAnimationFrame(handle)}
  },[audio])
  return <canvas className="voice-lake" ref={canvas} aria-hidden="true"/>
}
