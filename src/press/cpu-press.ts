/**
 * Portable drawing path for the same press, when the browser has no WebGL.
 * Static geometry is converted once into world-space faces. On a fixed camera,
 * feed only changes film coordinates, so it repaints just the visible print.
 */
import * as T from 'three'
import {sweep} from '../atlas/paper-renderer.ts'
import type {View} from '../atlas/paper-renderer.ts'
import type {createPress} from './geometry.ts'
type Device=ReturnType<typeof createPress>
type Material=T.MeshStandardMaterial|T.MeshBasicMaterial
type Surface={
 mesh:T.Mesh,finish:Material,xyz:Float32Array,normal:Float32Array,uv:Float32Array,film:boolean,
 version:number,albedo:[number,number,number],decal?:ImageData
}
const edge=1136,range=14.2,unit=edge/range
const sx=5/9.4,sz=-4.25/9.4
const clamp=(x:number,lo:number,hi:number)=>x<lo?lo:x>hi?hi:x
function page(n:number,m=n){
 const c=document.createElement('canvas')
 c.width=n;c.height=m
 return c
}
function extract(raw:T.Mesh,film:boolean){
  const source=raw.geometry
  const geo=source.index?source.toNonIndexed():source.clone()
  geo.applyMatrix4(raw.matrixWorld)
  const finish=raw.material as Material
  const xyz=geo.getAttribute('position').array as Float32Array
  const normal=geo.getAttribute('normal').array as Float32Array
  const uv=geo.getAttribute('uv').array as Float32Array
  const c=finish.color.clone().convertLinearToSRGB()
  const surface:Surface={mesh:raw,finish,xyz,normal,uv,film,version:-1,albedo:[c.r,c.g,c.b]}
  geo.dispose()
  return surface
}
function pigments(s:Surface){
  const tex=s.finish.map
  if(!tex||tex.version===s.version)return
  s.version=tex.version
  const image=tex.image as HTMLCanvasElement
  // Sample label art from a mip level close to the physical print size.
  const scale=s.film?.72:image.width>500?.31:1
  const src=page(Math.max(1,Math.round(image.width*scale)),Math.max(1,Math.round(image.height*scale)))
  const g=src.getContext('2d',{willReadFrequently:true})!
  g.imageSmoothingQuality='high'
  g.drawImage(image,0,0,src.width,src.height)
  s.decal=g.getImageData(0,0,src.width,src.height)
}
function shadowPlate(items:Surface[]){
 const depth=new Float32Array(edge*edge)
 depth.fill(-1)
 const transform:View={ax:unit,bx:unit*sx,cx:0,ay:0,by:unit*sz,cy:unit,x:edge*.5,y:edge*.5}
 for(const item of items)if(item.mesh.castShadow&&!item.finish.transparent)sweep(edge,edge,depth,item.xyz,transform)
 const cast=page(edge),sheet=page(edge)
 const ctx=cast.getContext('2d')!,copy=sheet.getContext('2d')!
 const pixels=ctx.createImageData(edge,edge)
 for(let i=0,j=0;i<depth.length;i++,j+=4)if(depth[i]>.02){
   pixels.data[j]=19;pixels.data[j+1]=57;pixels.data[j+2]=47;pixels.data[j+3]=48
 }
 ctx.putImageData(pixels,0,0)
 copy.filter='blur(3.7px)'
 copy.drawImage(cast,0,0)
 return {sheet,depth}
}
function layout(camera:T.OrthographicCamera,w:number,h:number):View{
 const e=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements
 return {ax:e[0]*w*.5,bx:e[4]*w*.5,cx:e[8]*w*.5,ay:-e[1]*h*.5,by:-e[5]*h*.5,cy:-e[9]*h*.5,x:(1+e[12])*w*.5-.5,y:(1-e[13])*h*.5-.5}
}
function projectGround(ctx:CanvasRenderingContext2D,v:View,bake:HTMLCanvasElement,contacts:T.Mesh[]){
 ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height)
 ctx.setTransform(v.ax,v.ay,v.cx,v.cy,v.x+.5,v.y+.5)
 ctx.drawImage(bake,-range/2,-range/2,range,range)
 for(const mesh of contacts){
   const m=mesh.material as T.MeshBasicMaterial
   const position=mesh.position
   const {width,height}=(mesh.geometry as T.PlaneGeometry).parameters
   ctx.globalAlpha=m.opacity
   ctx.drawImage(m.map!.image as HTMLCanvasElement,position.x-width/2,position.z-height/2,width,height)
 }
 ctx.globalAlpha=1;ctx.resetTransform()
}
class FilmMap {
  pixels:Int32Array
  coords:Float32Array
  n=0
  constructor(size:number){this.pixels=new Int32Array(size);this.coords=new Float32Array(size*3)}
  mark(i:number,u:number,v:number,shade:number){
    const j=this.n++
    this.pixels[j]=i*4
    this.coords[3*j]=u;this.coords[3*j+1]=v;this.coords[3*j+2]=shade
  }
  advance(out:Uint8ClampedArray,art:ImageData,offset:number){
    const {width:w,height:h,data:src}=art
    const stride=w*4
    // Bilinear repeat along the length of the film. Coordinates are already
    // clipped by the pressure bar, feed rollers and casing.
    for(let s=0,k=0;s<this.n;s++,k+=3){
      const p=this.pixels[s],u=this.coords[k],v=this.coords[k+1]-offset,g=this.coords[k+2]
      const yf=h*(v-Math.floor(v))
      const y=Math.floor(yf),fy=yf-y
      const xf=u*(w-1),x=Math.min(w-2,Math.max(0,Math.floor(xf))),fx=xf-x
      const idx=y*stride+x*4,jdx=(y===h-1?0:(y+1)*stride)+x*4
      const a=(1-fx)*(1-fy)*g,b=fx*(1-fy)*g,c=(1-fx)*fy*g,d=fx*fy*g
      for(let k=0;k<3;k++){
        out[p+k]=src[idx+k]*a+src[idx+k+4]*b+src[jdx+k]*c+src[jdx+k+4]*d+2.5
      }
      out[p+3]=255
    }
  }
}


function coats(s:Surface,eye:T.Vector3){
 const [r,g,b]=s.albedo,finish=s.finish
 const unlit=finish instanceof T.MeshBasicMaterial
 const metal=unlit?0:finish.metalness
 const rough=unlit?1:finish.roughness
 const emit=unlit?0:finish.emissiveIntensity
 const er=unlit?0:emit*finish.emissive.r,eg=unlit?0:emit*finish.emissive.g,eb=unlit?0:emit*finish.emissive.b
 // Shade recurring normal directions once per view. Long strips in the
 // reflected environment distinguish chrome, satin brass and painted panels.
 const palette=new Map<number,number>()
 return function tone(x:number,y:number,z:number){
   if(unlit)return 0xffffff
   const key=((x+1)*61+.5|0)+(((y+1)*61+.5|0)<<7)+(((z+1)*61+.5|0)<<14)
   const cache=palette.get(key)
   if(cache!==undefined)return cache
   const cosine=Math.min(1,Math.max(0,x*eye.x+y*eye.y+z*eye.z))
   const rx=2*cosine*x-eye.x,ry=2*cosine*y-eye.y,rz=2*cosine*z-eye.z
   const sun=Math.max(0,-x*.436+y*.821+z*.37)
   const fill=Math.max(0,.672*x+.510*y-.538*z)
   const diffuse=.693+.071*y+.289*sun+.197*fill
   const fresnel=(1-cosine)**4
   const smooth=1-rough
   const strip=(u:number,width:number)=>Math.exp(-u*u/(width*width))
   const lights=strip(rx+.55+.27*rz,.035+rough*.21)*strip(ry-.4,.68)
     +strip(ry-.38-.14*rx,.046+rough*.093)*.93
     +strip(ry+.033,.012+rough*.079)*.6
     +strip(rz+.51,.05+rough*.168)*strip(ry-.36,.45)*.84
   const reflect=.48+.37*ry+lights*(1.36-.63*rough)
   const base=diffuse*(1-.62*metal)+reflect*(.8*metal)
   const white=fresnel*(.165+smooth*.27)+lights*(.075+.12*metal)*smooth
   const a=clamp(Math.round(255*(r*(base+.016*sun)+white+.28*er)),0,255)
   const d=clamp(Math.round(255*(g*(base+.012*fill)+white+.28*eg)),0,255)
   const f=clamp(Math.round(255*(b*(base-.024*sun+.018*fill)+white*.99+.28*eb)),0,255)
   const tint=a+(d<<8)+(f<<16)
   palette.set(key,tint)
   return tint
 }
}

type Frame={view:View,eye:T.Vector3,print:FilmMap,output:ImageData,z:Float32Array,baked:Float32Array,fast:boolean}
function surface(s:Surface,frame:Frame){
 const {view:m,eye,print,output,z,baked,fast}=frame
 const {width:w,height:h,data:out}=output
 const shade=coats(s,eye)
 pigments(s)
 const v=s.xyz,n=s.normal,uv=s.uv,map=s.decal,film=s.film
 const side=s.finish.side
 const gloss=!fast&&s.finish instanceof T.MeshStandardMaterial
 const darken=s.mesh.receiveShadow
 const skip=fast?.06:.014
 for(let i=0,j=0;i<v.length;i+=9,j+=6){
   const ax=v[i],ay=v[i+1],az=v[i+2],bx=v[i+3],by=v[i+4],bz=v[i+5],cx=v[i+6],cy=v[i+7],cz=v[i+8]
   const x0=m.x+ax*m.ax+ay*m.bx+az*m.cx,x1=m.x+bx*m.ax+by*m.bx+bz*m.cx,x2=m.x+cx*m.ax+cy*m.bx+cz*m.cx
   const left=Math.ceil(Math.max(0,Math.min(x0,x1,x2))),right=Math.floor(Math.min(w-1,Math.max(x0,x1,x2)))
   if(left>right)continue
   const y0=m.y+ax*m.ay+ay*m.by+az*m.cy,y1=m.y+bx*m.ay+by*m.by+bz*m.cy,y2=m.y+cx*m.ay+cy*m.by+cz*m.cy
   const top=Math.ceil(Math.max(0,Math.min(y0,y1,y2))),bottom=Math.floor(Math.min(h-1,Math.max(y0,y1,y2)))
   if(bottom<top)continue
   const ab=x1-x0,ac=x2-x0,ba=y1-y0,ca=y2-y0
   const det=ab*ca-ac*ba
   if(Math.abs(det)<skip||det>0&&side===T.FrontSide||det<0&&side===T.BackSide)continue
   const sign=det<0?1:-1
   const ux=ca/det,uy=-ac/det,vx=-ba/det,vy=ab/det
   const rise=by-ay,ramp=cy-ay
   const darkX=(ax+sx*ay)*unit+edge*.5,darkZ=(az+sz*ay)*unit+edge*.5
   const dbx=(bx-ax+sx*rise)*unit,dbz=(bz-az+sz*rise)*unit,dcx=(cx-ax+sx*ramp)*unit,dcz=(cz-az+sz*ramp)*unit
   const c0=shade(sign*n[i],sign*n[i+1],sign*n[i+2])
   const c1=gloss?shade(sign*n[i+3],sign*n[i+4],sign*n[i+5]):c0
   const c2=gloss?shade(sign*n[i+6],sign*n[i+7],sign*n[i+8]):c0
   const r=c0&255,g=(c0>>8)&255,b=c0>>16
   const r1=(c1&255)-r,r2=(c2&255)-r,g1=((c1>>8)&255)-g,g2=((c2>>8)&255)-g,b1=(c1>>16)-b,b2=(c2>>16)-b
   for(let py=top;py<=bottom;py++){
     let k=py*w+left,u=(left-x0)*ux+(py-y0)*uy,t=(left-x0)*vx+(py-y0)*vy
     for(let x=left;x<=right;x++,u+=ux,t+=vx,k++){
       if(u<-.000004||t<-.000004||u+t>1.000004)continue
       const ht=ay+u*rise+t*ramp
       if(ht+.00001<z[k])continue
       let rr=r+u*r1+t*r2,gg=g+u*g1+t*g2,bb=b+u*b1+t*b2,opacity=1
       if(darken){
         const a=darkX+dbx*u+dcx*t,d=darkZ+dbz*u+dcz*t
         const ix=a|0,iz=d|0,q=iz*edge+ix,dh=ht+.028
         if(ix>=1&&ix<edge-1&&iz>=1&&iz<edge-1){
           const fx=a-ix,fy=d-iz
           const occlusion=fast?Number(baked[q]>dh):
             ((1-fx)*Number(baked[q]>dh)+fx*Number(baked[q+1]>dh))*(1-fy)+
             ((1-fx)*Number(baked[q+edge]>dh)+fx*Number(baked[q+edge+1]>dh))*fy
           rr*=1-occlusion*.245;gg*=1-occlusion*.222;bb*=1-occlusion*.19
         }
       }
       if(map){
         const ss=(1-u-t)*uv[j]+u*uv[j+2]+t*uv[j+4],tt=(1-u-t)*uv[j+1]+u*uv[j+3]+t*uv[j+5]
         if(film){
           print.mark(k,ss,1-tt,(rr+gg+bb)/(255*3))
           z[k]=ht
           continue
         }
         const n0=(Math.round((1-tt)*(map.height-1))*map.width+Math.round(ss*(map.width-1)))*4
         opacity=map.data[n0+3]/255
         if(opacity<.05)continue
         rr*=map.data[n0]/255;gg*=map.data[n0+1]/255;bb*=map.data[n0+2]/255
       }
       z[k]=ht
       const index=k*4
       out[index]=rr*opacity+out[index]*(1-opacity);out[index+1]=gg*opacity+out[index+1]*(1-opacity)
       out[index+2]=bb*opacity+out[index+2]*(1-opacity);out[index+3]=255
     }
   }
 }
}



export function cpuPress(canvas:HTMLCanvasElement,press:Device){
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 if(!ctx)throw Error('无法准备本机打样预览')
 canvas.dataset.engine='software'
 press.root.updateMatrixWorld(true)
 const pieces:Surface[]=[],contacts:T.Mesh[]=[]
 let film:Surface|undefined
 press.root.traverse(m=>{
    if(!(m instanceof T.Mesh))return
    if(!m.material.depthWrite&&m.material.transparent){contacts.push(m);return}
    const item=extract(m,m===press.sheet)
    if(item.film)film=item
    else pieces.push(item)
 })
 if(!film)throw Error('缺少卷膜')
 const plate=shadowPlate(pieces)
 pieces.sort((a,b)=>Number(a.finish.transparent)-Number(b.finish.transparent))
 let frame:Frame|undefined
 let print:FilmMap|undefined
 let depth:Float32Array|undefined
 const draw=(camera:T.OrthographicCamera,width:number,height:number,full:boolean,fast:boolean)=>{
   if(full||!frame){
     const ratio=fast?Math.max(.54,Math.min(.9,740/width)):Math.max(.95,Math.min(2,1520/width))
     const w=Math.round(width*ratio),h=Math.round(height*ratio)
     if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h}
     const view=layout(camera,w,h)
     projectGround(ctx,view,plate.sheet,contacts)
     const output=ctx.getImageData(0,0,w,h)
     const eye=camera.getWorldDirection(new T.Vector3()).negate()
     if(!print||print.pixels.length<w*h*.45)print=new FilmMap(Math.ceil(w*h*.45))
     if(!depth||depth.length<w*h)depth=new Float32Array(w*h)
     depth.fill(-2,0,w*h);print.n=0
     frame={view,eye,output,z:depth,baked:plate.depth,fast,print}
     for(const p of pieces)surface(p,frame)
     surface(film!,frame)
   }
   const {output}=frame
   frame.print.advance(output.data,film!.decal!,film!.finish.map!.offset.y)
   ctx.putImageData(output,0,0)
 }
 return draw
}
