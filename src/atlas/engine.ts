import * as T from 'three'
import { softwareTown } from './paper-renderer.ts'
import { Solid } from './solid.ts'
import { makeGround } from './ground.ts'
import { buildSite } from './industry.ts'
import { crossing } from './crossing.ts'
import { townLife } from './life.ts'
import { aspect, span, place } from './plan.ts'
import type { Table } from './plan.ts'

export type Anchor={id:string,x:number,y:number,tip:number,foot:number,pad?:[number,number][],port?:[number,number],w?:number,h?:number}
export type Viewport={home:()=>void,rotate:(d:number)=>void,locate:(id:string)=>void,nudge:(delta:number,dp:number,end?:boolean)=>void,dispose:()=>void,scale?:(delta:number)=>void,pause?:(paused:boolean)=>void}
export function buildTable(canvas:HTMLCanvasElement,t:Table,update:(v:Anchor[])=>void,onReady:()=>void,compact?:{width:number,height:number},motionLayer?:HTMLCanvasElement):Viewport{
  const context=canvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true})
  const renderer=context?new T.WebGLRenderer({canvas,context,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true}):null
  if(renderer){
    canvas.dataset.engine='webgl'
    renderer.setClearColor(0xecf0dc)
    renderer.outputColorSpace=T.SRGBColorSpace
    renderer.shadowMap.enabled=true
    renderer.shadowMap.type=T.PCFShadowMap
    renderer.shadowMap.autoUpdate=false
    renderer.shadowMap.needsUpdate=true
  }
  const scene=new T.Scene()
  const camera=new T.OrthographicCamera(-span/2,span/2,span/(2*aspect),-span/(2*aspect),1,550)
  scene.fog=new T.Fog(0xf5f4df,251,380)
  const key=new T.DirectionalLight(0xfff3d6,2.37)
  key.position.set(-42,65,28)
  key.castShadow=true
  const sc=key.shadow.camera
  sc.left=-82;sc.right=82;sc.top=76;sc.bottom=-77;sc.near=1;sc.far=198;sc.updateProjectionMatrix()
  key.shadow.mapSize.set(2048,2048);key.shadow.bias=-.00026;key.shadow.normalBias=.068;key.shadow.radius=2.7
  scene.add(key,key.target)
  scene.add(new T.HemisphereLight(0xe4fffc,0xb4c3a5,1.53))
  const fill=new T.DirectionalLight(0xe1f2fe,.48)
  fill.position.set(30,19,-62);scene.add(fill)
  const s=new Solid(t.seed)
  for(const l of t.lots)buildSite(s,t,l)
  crossing(s,t,!!motionLayer)
  const field=makeGround(t,s)
  scene.add(field)
  const town=s.mesh(),letters=s.labels()
  scene.add(town,letters)
  const life=motionLayer?townLife(motionLayer,town.geometry.getAttribute('position').array as Float32Array):undefined
  const cpu=renderer?null:softwareTown(canvas,town.geometry,field.material.map!.image as HTMLCanvasElement,field.geometry.parameters.width,letters.material.map!.image as HTMLCanvasElement,s.signs)
  let width=0,height=0,angle=0,theta=.709,zoom=1,centerX=0,centerZ=0,digest=0,dead=false,lastQuality=0
  let zoomFrame=0,moving=false
  const quiet=matchMedia('(prefers-reduced-motion: reduce)').matches
  const pos=new T.Vector3()
  const anchors=()=>{
    const project=(x:number,y:number,z:number)=>pos.set(x,y,z).project(camera)
    return t.lots.filter(l=>l.org).map(l=>{
      const {x,y}=project(l.x,0,l.z)
      function locate(dx:number,dz:number,up:number):[number,number]{
        const [wx,wz]=place(l,dx,dz)
        const p=project(wx,up,wz)
        return [(1+p.x)*50,(1-p.y)*50]
      }
      const corners=[[-1,-1],[1,-1],[1,1],[-1,1]]
      const pad=corners.map(([sx,sz])=>locate(sx*(l.w/2+.47),sz*(l.d/2+.47),.01))
      const roof=corners.map(([sx,sz])=>locate(sx*l.w*.31,sz*l.d*.24-1.6,l.h*.76))
      const tip=Math.min(...roof.map(p=>p[1]))
      const foot=Math.max(...pad.map(p=>p[1]))
      return {id:l.id,x:(1+x)*50,y:(1-y)*50,tip,foot,pad,w:width,h:height,
        port:locate(l.w*(l.x>0?-.35:.29),-1.3,l.kind==='proposal'?3.75:l.kind==='mill'?5.25:l.kind==='provider'?6.19:5.11)}
    })
  }
  function render(quality=1){
    if(dead)return
    const w=compact?.width??canvas.clientWidth,h=compact?.height??canvas.clientHeight
    if(!w||!h)return
    if(width!==w||height!==h||quality!==lastQuality){
      width=w;height=h
      lastQuality=quality
      const resolution=Math.max(.43,Math.min(2.75,Math.max(1.84,window.devicePixelRatio),(renderer?2360:2090)/w)*quality)
      if(renderer){
        renderer.setPixelRatio(resolution)
        renderer.setSize(w,h,false)
      }else{
        canvas.width=Math.round(w*resolution)
        canvas.height=Math.round(h*resolution)
      }
    }
    const a=w/h,visibleWidth=compact?Math.max(119,Math.min(139,a*59)):Math.max(span,span*a/aspect)
    if(compact){theta=Math.max(.511,Math.min(.75,.713-(a-aspect)*.157));centerZ=-1}
    camera.left=-visibleWidth/2;camera.right=visibleWidth/2;camera.top=visibleWidth/(2*a);camera.bottom=-camera.top
    camera.zoom=zoom
    camera.position.set(centerX+Math.sin(angle)*Math.cos(theta)*231,Math.sin(theta)*231,centerZ+Math.cos(angle)*Math.cos(theta)*231)
    camera.lookAt(centerX,0,centerZ)
    camera.updateProjectionMatrix()
    if(renderer)renderer.render(scene,camera)
    else if(cpu){
      camera.updateMatrixWorld()
      cpu({cx:centerX,cz:centerZ,pitch:theta,angle,scale:canvas.width*zoom/visibleWidth},quality>.9)
    }
    life?.set({angle,pitch:theta,centerX,centerZ,span:visibleWidth/zoom,w,h},quality<.96)
    update(anchors())
  }
  function request(){
    if(digest||dead)return
    digest=requestAnimationFrame(()=>{digest=0;render(moving?.31:1)})
  }
  const obs=new ResizeObserver(()=>{if(canvas.clientWidth!==width||canvas.clientHeight!==height)request()})
  render();if(!compact)obs.observe(canvas);onReady()
  function travel(x:number,z:number,size:number,a:number,p:number){
    cancelAnimationFrame(zoomFrame)
    const started=performance.now(),dx=centerX,dz=centerZ,ax=angle,tz=zoom,tp=theta
    // Take the shortest arc when returning home after orbiting.
    const delta=Math.atan2(Math.sin(a-ax),Math.cos(a-ax))
    const animate=(time:number)=>{
      if(dead)return
      const spanMs=tz===size&&tz>1?850:tz===size?480:720
      const f=quiet?1:Math.max(0,Math.min(1,(time-started)/spanMs)),t=f*f*f*(10+f*(6*f-15))
      centerX=dx+(x-dx)*t;centerZ=dz+(z-dz)*t
      // Pull back on trips between buildings so the intervening shore remains visible.
      const arc=tz>1&&size>1?Math.min(.43,Math.hypot(x-dx,z-dz)*.0066):0
      zoom=(tz+(size-tz)*t)*(1-arc*Math.sin(t*Math.PI))
      angle=ax+delta*t;theta=tp+(p-tp)*t
      if(f<1)zoomFrame=requestAnimationFrame(animate)
      else{angle=a;moving=false}
      render(f<1?.45:1)
    }
    zoomFrame=requestAnimationFrame(animate)
  }
  function nudge(dx:number,dy:number,end=false){
    cancelAnimationFrame(zoomFrame);moving=!end
    angle+=dx;theta=Math.max(.44,Math.min(1.24,theta+dy))
    request()
  }
  function home(){
    travel(0,0,1,0,.709)
  }
  function rotate(d:number){travel(centerX,centerZ,zoom,angle+d,theta)}
  function scale(d:number){travel(centerX,centerZ,Math.max(.8,Math.min(3.35,zoom*d)),angle,theta)}
  function locate(id:string){
    const lot=t.lots.find(l=>l.id===id)
    if(!lot)return home()
    const fit=Math.max(span,span*width/Math.max(height,1)/aspect)
    const scale=Math.min(3.16,fit/(lot.w*1.51),fit*height/Math.max(1,width)/(lot.d*.71+lot.h*.88+5.8))
    travel(lot.x,lot.z-2.61,scale,lot.yaw-Math.sign(lot.x)*.38,.66)
  }
  function dispose(){
    if(dead)return
    dead=true
    cancelAnimationFrame(zoomFrame);cancelAnimationFrame(digest);obs.disconnect();life?.dispose()
    field.geometry.dispose();field.material.map?.dispose();field.material.dispose()
    town.geometry.dispose();town.material.dispose();letters.geometry.dispose();letters.material.map?.dispose();letters.material.dispose()
    key.shadow.dispose();renderer?.dispose()
    if(compact)renderer?.forceContextLoss()
  }
  return {home,rotate,locate,nudge,dispose,scale,pause:life?.pause}
}
