import * as T from 'three'
import {getMaster} from './art.ts'
import {receiptPlate} from './proof-print.ts'
import type {Proof} from './proof-print.ts'
import {shell} from './shell.ts'
import {laminate} from './laminate.ts'

const pi=Math.PI
const clamp=T.MathUtils.clamp
export type Table={
  flip:(back:boolean)=>void
  set:(p:Proof)=>void
  dispose:()=>void
}
function isRear(angle:number){return Math.round(angle/pi)%2!==0}
export function mountTable(el:HTMLCanvasElement,first:Proof,reverse:boolean,show:(back:boolean)=>void,backup?:typeof import('./cpu-proof.ts').dryProof):Table{
  const renderer=backup?null:new T.WebGLRenderer({canvas:el,antialias:true,alpha:true,powerPreference:'high-performance'})
  if(renderer){
    el.dataset.engine='webgl'
    renderer.outputColorSpace=T.SRGBColorSpace
    renderer.setClearColor(0xffffff,0)
  }
  const stage=new T.Scene()
  const camera=new T.OrthographicCamera(-2,2,2,-2,.1,13)
  camera.position.z=5
  const front=laminate(getMaster(first)),back=laminate(receiptPlate(first))
  const edge=new T.MeshStandardMaterial({roughness:.43,metalness:.16,color:0xcaad72,side:T.DoubleSide})
  const mesh=new T.Mesh(shell(first.style),[front.material,back.material,edge])
  const fill=new T.HemisphereLight(0xfffdea,0x6f6654,1.53)
  const lamp=new T.DirectionalLight(0xfff4d5,1.18)
  lamp.position.set(-3,5,4)
  stage.add(mesh,fill,lamp)
  const drawLocal=backup?.(el,mesh,front.texture,back.texture)
  const low=window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let current=first
  let rest=reverse?pi:0,goal=rest+.092
  let yaw=low?goal:rest-.58,pitch=low?0:-.125,roll=low?0:.036
  let goalY=.014,goalR=-.023,drag=false,ready=true
  let x=0,y=0,start=0,t=0,fling=0,now=0,distance=0
  let frame=0,last=0
  let swing:{from:number,start:number}|undefined
  function paint(){
    if(!ready)return
    mesh.rotation.set(pitch,yaw,roll,'ZXY')
    if(renderer)renderer.render(stage,camera)
    else drawLocal?.(camera,!!swing||Math.abs(goal-yaw)+Math.abs(goalY-pitch)+Math.abs(goalR-roll)>.013)
    const spread=.35+.65*Math.abs(Math.cos(yaw))
    el.style.setProperty('--shadow',spread.toFixed(3))
    const sibling=el.parentElement
    if(sibling)sibling.style.setProperty('--shadow',spread.toFixed(3))
  }
  function tick(time:number){
    frame=0
    if(!ready)return
    const dt=last?clamp((time-last)/1000,.006,.046):1/50
    last=time
    const q=low?1:1-Math.exp(-dt*(drag?29:7.3))
    let rise=0
    if(swing){
      const t=clamp((time-swing.start)/840,0,1)
      const f=t*t*(3-2*t)
      yaw=swing.from+(goal-swing.from)*f
      rise=Math.sin(pi*t)
      if(t===1)swing=undefined
    }else yaw+=(goal-yaw)*q
    pitch+=(goalY+rise*.103-pitch)*q;roll+=(goalR-rise*.042-roll)*q
    mesh.position.y=.053*rise
    paint()
    if(swing||Math.abs(goal-yaw)+Math.abs(goalY-pitch)+Math.abs(goalR-roll)>.0008)flush()
  }
  function flush(){if(ready&&!frame)frame=requestAnimationFrame(tick)}
  function resize(){
    if(!ready)return
    const w=el.clientWidth,h=el.clientHeight
    if(!w||!h)return
    const density=clamp(Math.min(1360/w,1664/h,Math.max(1.4,window.devicePixelRatio)),.9,2.3)
    const ratio=w/h,visible=Math.max(3.05,2.41/ratio)
    camera.top=visible*.5;camera.bottom=-visible*.5
    camera.right=visible*ratio*.5;camera.left=-camera.right
    camera.updateProjectionMatrix()
    renderer?.setDrawingBufferSize(w,h,density)
    paint()
  }
  const observer=new ResizeObserver(resize)
  observer.observe(el);resize();flush()
  function align(angle:number){
    rest=angle
    const b=isRear(rest)
    goal=rest+(b?-.031:.092);goalY=.014;goalR=b?.007:-.023
    flush()
  }
  function flip(b:boolean){
    if(!drag&&b===isRear(rest)){align(rest);return}
    if(!low)swing={from:yaw,start:performance.now()}
    align(rest+(isRear(rest)?-pi:pi))
  }
  function down(e:PointerEvent){
    if(!e.isPrimary||e.button>0)return
    el.setPointerCapture(e.pointerId)
    el.dataset.held='true'
    drag=true;swing=undefined;x=e.clientX;y=e.clientY;start=yaw;fling=0;distance=0
    now=performance.now();t=e.clientX
  }
  function move(e:PointerEvent){
    if(!e.isPrimary)return
    if(drag){
      const dx=e.clientX-x,dy=e.clientY-y,stamp=performance.now()
      if(stamp-now>3){
        fling=clamp((e.clientX-t)/(stamp-now),-1.1,1.1)
        now=stamp;t=e.clientX
      }
      distance=Math.max(distance,Math.hypot(dx,dy))
      if(distance<4)return
      goal=start+dx/Math.min(el.clientWidth,el.clientHeight*.88)*pi*1.93
      goalY=clamp(-dy/el.clientHeight*2.65,-.94,.94);goalR=clamp(-dx/el.clientWidth*.11,-.08,.08)
      flush()
    }else if(!low&&!swing&&e.pointerType==='mouse'){
      const rect=el.getBoundingClientRect()
      const X=(e.clientX-rect.x)/rect.width-.5
      const Y=(e.clientY-rect.y)/rect.height-.5
      goal=rest+X*(isRear(rest)?.34:.55)
      goalY=-Y*.39;goalR=(isRear(rest)?.006:-.02)+X*.025
      flush()
    }
  }
  function up(e:PointerEvent){
    if(!e.isPrimary||!drag)return
    if(el.hasPointerCapture(e.pointerId))el.releasePointerCapture(e.pointerId)
    el.dataset.held='';drag=false
    if(e.type==='pointercancel'){align(rest);return}
    if(distance<=4){const b=!isRear(rest);flip(b);show(b);return}
    const extra=performance.now()-now<115?fling*.62:0
    const snap=Math.round((goal+extra)/pi)*pi
    align(snap);show(isRear(snap))
  }
  function leave(){if(!drag)align(rest)}
  el.addEventListener('pointerdown',down)
  el.addEventListener('pointermove',move)
  el.addEventListener('pointerup',up)
  el.addEventListener('pointercancel',up)
  el.addEventListener('pointerleave',leave)
  return {
    flip,
    set(next){
      if(next.name!==current.name||next.style!==current.style||next.title!==current.title){
        front.replace(getMaster(next))
        if(next.style!==current.style){
          mesh.geometry.dispose()
          mesh.geometry=shell(next.style)
        }
        if(!low){swing=undefined;yaw=rest-.35;roll=.08}
      }
      back.replace(receiptPlate(next))
      current=next
      flush()
    },
    dispose(){
      ready=false;observer.disconnect();cancelAnimationFrame(frame)
      el.removeEventListener('pointerdown',down);el.removeEventListener('pointermove',move)
      el.removeEventListener('pointerup',up);el.removeEventListener('pointercancel',up);el.removeEventListener('pointerleave',leave)
      mesh.geometry.dispose();edge.dispose();front.dispose();back.dispose();renderer?.dispose()
    }
  }
}
