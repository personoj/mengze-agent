import * as T from 'three'
import type { WorkOrder } from './art.ts'
import { trimRatio } from './art.ts'
import { createPress } from './geometry.ts'
import { studioSky } from './materials.ts'

export type FilmPoint={index:number,x:number,y:number}
export type FilmInput={point:(at?:FilmPoint)=>void,select:(at:FilmPoint,touch:boolean)=>void}
export type PressController={
  bind:(input?:FilmInput)=>void
  locate:(index:number)=>FilmPoint
  update:(jobs:WorkOrder[],hours:number,focus:number)=>void
  play:(complete?:()=>void)=>void
  reset:()=>void
  turn:(x:number,y:number)=>void
  pause:()=>void
  dispose:()=>void
}
export function mountPress(canvas:HTMLCanvasElement,company:string,work:WorkOrder[],onReady:()=>void,hours=0,backup?:typeof import('./cpu-press.ts').cpuPress):PressController{
  const renderer=backup?null:new T.WebGLRenderer({
    canvas,antialias:true,alpha:true,powerPreference:'high-performance',
    preserveDrawingBuffer:true,stencil:false,
  })
  if(renderer){
  canvas.dataset.engine='webgl'
  renderer.setClearColor(0xffffff,0)
  renderer.outputColorSpace=T.SRGBColorSpace
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=.8
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.VSMShadowMap
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.needsUpdate=true
  }
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-5.4,5.4,3.6,-3.6,.1,100)
  const sky=studioSky()
  scene.environment=sky
  scene.environmentIntensity=.46
  const key=new T.DirectionalLight(0xfff2de,1.95)
  key.position.set(-5,11,4.25);key.target.position.set(0,1.6,0)
  key.castShadow=true
  const shadowCam=key.shadow.camera
  shadowCam.left=-6.8;shadowCam.right=6.8;shadowCam.top=6.5;shadowCam.bottom=-6.5;shadowCam.near=2;shadowCam.far=22;shadowCam.updateProjectionMatrix()
  key.shadow.mapSize.set(1024,1024);key.shadow.normalBias=.018;key.shadow.bias=-.00025;key.shadow.radius=8;key.shadow.blurSamples=13
  scene.add(key,key.target)
  const fill=new T.HemisphereLight(0xe0fff8,0xc5b99b,.36)
  scene.add(fill)
  const rim=new T.DirectionalLight(0xe2f6ff,1.29)
  rim.position.set(5,3.8,-4);scene.add(rim)
  const ground=new T.Mesh(new T.PlaneGeometry(26,19),new T.ShadowMaterial({color:0x12372d,opacity:.20,transparent:true,depthWrite:false}))
  ground.rotation.x=-Math.PI/2;ground.receiveShadow=true
  scene.add(ground)
  const press=createPress(company,work,hours)
  scene.add(press.root)
  const software=backup?.(canvas,press)
  const camTarget=new T.Vector3(0,1.59,.48)
  let width=1,height=1,pixel=1
  const d0=.47,p0=.43
  let yaw=d0,pitch=p0,goalYaw=d0,goalPitch=p0
  let scale=1,goalScale=1
  let frame=0,dead=false,dragging=false,moved=0
  let start=-1,turns=0,offset=0,complete:(()=>void)|undefined
  let initial=true
  const noMove=matchMedia('(prefers-reduced-motion: reduce)').matches
  let lastFrame=0,dirty=true
  const bounds:T.Vector3[]=[]
  for(const [w,y0,y1,z0,z1] of [[3.68,0,3.37,-2.07,1.77],[2.43,3.31,4.1,-1.53,-.46],[3.03,0,1.43,2.14,3.32]]){
    for(const x of [-w,w])for(const y of [y0,y1])for(const z of [z0,z1])bounds.push(new T.Vector3(x,y,z))
  }
  const projected=new T.Vector3()
  const lights=[key,rim,fill]
  for(const light of lights)light.layers.enable(1)
  function draw(full:boolean,moving=false){
    if(dead||!width||!height)return
    if(full){
      const aspect=width/height
      camera.position.set(15*Math.sin(yaw)*Math.cos(pitch),15*Math.sin(pitch),15*Math.cos(yaw)*Math.cos(pitch)).add(camTarget)
      camera.lookAt(camTarget)
      camera.updateMatrixWorld()
      let l=1e6,r=-1e6,t=-1e6,b=1e6
      for(const p of bounds){
        projected.copy(p).applyMatrix4(camera.matrixWorldInverse)
        l=Math.min(l,projected.x);r=Math.max(r,projected.x);t=Math.max(t,projected.y);b=Math.min(b,projected.y)
      }
      const inConversation=canvas.closest('.inplace-press')!==null
      const h=Math.max(6.48,(t-b)*(inConversation?1.18:1.062),(r-l)*1.13/aspect)/scale
      const vertical=(t+b)/2-(inConversation?h*.038:0)
      camera.top=vertical+h/2;camera.bottom=vertical-h/2
      camera.right=(l+r+h*aspect)/2;camera.left=(l+r-h*aspect)/2
      camera.updateProjectionMatrix()
    }
    // The view is stationary most of the time. Preserve both color and
    // depth from the last full pass. Only the printable surface needs a
    // fresh raster pass when its UVs move. A camera change invalidates it.
    if(renderer){
      renderer.autoClear=full
      camera.layers.set(full?0:1)
      renderer.render(scene,camera)
      camera.layers.set(0)
      renderer.autoClear=true
    }else if(software){
      if(full)press.root.updateMatrixWorld()
      software(camera,width,height,full,moving)
    }
    dirty=false
    if(initial){initial=false;onReady()}
  }
  function tick(t:number){
    frame=0
    if(dead)return
    const dt=lastFrame?Math.max(.008,Math.min(.067,(t-lastFrame)*.001)):1/60
    lastFrame=t
    const k=noMove?1:1-Math.exp(-dt*(dragging?24:8))
    yaw+=(goalYaw-yaw)*k;pitch+=(goalPitch-pitch)*k;scale+=(goalScale-scale)*k
    if(start>=0){
      if(!start)start=t
      const f=noMove?1:Math.min(1,(t-start)/2950)
      const ease=f<.19?f*f/.3078:f>.81?1-(1-f)*(1-f)/.3078:(f-.095)/.81
      press.travel(offset+Math.min(1,ease)*press.pitch*turns)
      if(f>=1){
        offset+=press.pitch*turns;start=-1
        complete?.();complete=undefined
      }
    }
    const adjusting=Math.abs(goalYaw-yaw)+Math.abs(goalPitch-pitch)+Math.abs(scale-goalScale)>.001
    draw(dirty||start<0||adjusting,adjusting)
    if(start>=0||adjusting)request()
  }
  const request=()=>{if(!frame&&!dead)frame=requestAnimationFrame(tick)}
  function resize(){
    const w=canvas.clientWidth||Math.min(706,Math.max(320,window.innerWidth-452))
    const h=canvas.clientHeight||(w<475?270:407)
    const k=Math.max(.89,Math.min(window.devicePixelRatio||1,1.75,1400/w))
    if(w===width&&h===height&&k===pixel)return
    width=w;height=h;pixel=k
    // Resizing clears the WebGL drawing buffer. Draw immediately in this
    // layout pass, before the browser can present the cleared surface.
    renderer?.setDrawingBufferSize(width,height,pixel);draw(true)
  }
  const ro=new ResizeObserver(resize)
  ro.observe(canvas);resize()
  let prev=[0,0]
  const ray=new T.Raycaster(),pointer=new T.Vector2()
  let listeners:FilmInput|undefined
  let jobCount=work.length,hot=-1
  const locate=(index:number)=>{
    const u=trimRatio+(1-2*trimRatio)*(index+.5)/Math.max(1,jobCount)
    const point=press.anchor(u).project(camera)
    return {index,x:(point.x+1)*.5,y:(1-point.y)*.5}
  }
  function hit(e:PointerEvent){
    if(!listeners||!jobCount)return -1
    const rect=canvas.getBoundingClientRect()
    pointer.set(2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height)
    ray.far=Infinity
    ray.setFromCamera(pointer,camera)
    const surface=ray.intersectObject(press.sheet,false)[0]
    if(!surface?.uv)return -1
    const u=(surface.uv.x-trimRatio)/(1-2*trimRatio)
    if(u<0||u>=1)return -1
    // Only raycast the casing after a hit on the web. This prevents picking
    // the hidden part of a roll through the enamel or a side bearing.
    ray.far=surface.distance-.002
    if(ray.intersectObject(press.cover,true).length)return -1
    return Math.floor(u*jobCount)
  }
  function light(index:number,force=false){
    if(hot===index&&!force)return
    hot=index
    canvas.dataset.film=index>=0?String(index):''
    listeners?.point(index>=0?locate(index):undefined)
  }
  function leave(e:PointerEvent){if(!dragging&&e.pointerType!=='touch')light(-1)}
  const turn=(x:number,y:number)=>{
    dirty=true
    goalYaw=T.MathUtils.clamp(goalYaw+x,-1.14,1.29)
    goalPitch=T.MathUtils.clamp(goalPitch+y,.12,1.12)
    request()
  }
  const down=(e:PointerEvent)=>{
    if(!e.isPrimary||e.button>0)return
    dragging=true;prev=[e.clientX,e.clientY];moved=0
    canvas.setPointerCapture(e.pointerId)
    canvas.dataset.drag='on'
  }
  const move=(e:PointerEvent)=>{
    if(!e.isPrimary)return
    if(!dragging){if(e.pointerType!=='touch')light(hit(e));return}
    const dx=e.clientX-prev[0],dy=e.clientY-prev[1]
    moved+=Math.abs(dx)+Math.abs(dy)
    if(moved>4){light(-1);turn(-dx*3.8/width,dy*1.72/height)}
    prev=[e.clientX,e.clientY]
  }
  const up=(e:PointerEvent)=>{
    if(!dragging||!e.isPrimary)return
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId)
    dragging=false;canvas.dataset.drag=''
    if(moved<=4&&e.type==='pointerup'){
      const index=hit(e)
      light(index,true)
      if(index>=0)listeners?.select(locate(index),e.pointerType==='touch')
    }else light(-1)
  }
  canvas.addEventListener('pointerdown',down)
  canvas.addEventListener('pointermove',move)
  canvas.addEventListener('pointerup',up)
  canvas.addEventListener('pointercancel',up)
  canvas.addEventListener('pointerleave',leave)
  return {
    locate,
    bind(input){if(!input)light(-1);listeners=input},
    update(jobs,hours,focus){jobCount=jobs.length;dirty=true;press.setOrders(jobs,focus,hours);request()},
    play(cb){
      if(dead)return
      complete=cb;turns=2;start=0;request()
    },
    pause(){start=-1;complete=undefined;request()},
    reset(){dirty=true;goalYaw=d0;goalPitch=p0;goalScale=1;request()},
    turn,
    dispose(){
      dead=true
      cancelAnimationFrame(frame)
      ro.disconnect()
      canvas.removeEventListener('pointerdown',down)
      canvas.removeEventListener('pointermove',move)
      canvas.removeEventListener('pointerup',up)
      canvas.removeEventListener('pointercancel',up)
      canvas.removeEventListener('pointerleave',leave)
      listeners=undefined
      const textures=new Set<T.Texture>()
      const mats=new Set<T.Material>()
      scene.traverse(obj=>{
        if(obj instanceof T.Mesh){
          obj.geometry.dispose()
          const materials=Array.isArray(obj.material)?obj.material:[obj.material]
          for(const m of materials){mats.add(m);for(const t of Object.values(m))if(t instanceof T.Texture)textures.add(t)}
        }
      })
      for(const v of mats)v.dispose()
      for(const v of textures)v.dispose()
      key.shadow.dispose();sky.dispose()
      renderer?.dispose();renderer?.forceContextLoss()
    }
  }
}
