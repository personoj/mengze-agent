/**
 * Orthographic software renderer for workstations without WebGL. The town
 * is always viewed from above. At one screen position, a higher world-space
 * Y is always nearer to the eye. The same property gives an inexpensive
 * height map from the sun. Both passes consume the original triangle soup.
 */
import type {BufferGeometry} from 'three'
import type {Billboard} from './solid.ts'

type Position={cx:number,cz:number,angle:number,pitch:number,scale:number}
type Vec=[number,number,number]
const shadowWidth=1920
const shadowScale=shadowWidth/192
const sx=42/65,sz=-28/65
const gamma=Uint8Array.from({length:4097},(_,i)=>{
  const u=i/4096
  return Math.round(255*(u<.0031308?12.92*u:1.055*Math.pow(u,1/2.4)-.055))
})
const srgb=(v:number)=>gamma[Math.min(4096,Math.max(0,Math.round(v*4096)))]
const light=1/Math.hypot(42,65,28)
const fill=1/Math.hypot(30,19,62)
const shadowFloor=-.049

/** Linear scene radiance, encoded once per triangle. Store susceptibility to
 * direct shadow in the spare byte until the final pass. */
export function pigment(x:number,y:number,z:number,r:number,g:number,b:number){
 const sun=.755*Math.max(0,(-42*x+65*y+28*z)*light)
 const side=.153*Math.max(0,(30*x+19*y-62*z)*fill)
 const a=.487*(.5+.5*y),d=.487-a
 const red=srgb(r*(sun+.769*side+.776*a+.456*d))
 const green=srgb(g*(.896*sun+.922*side+a+.546*d))
 const blue=srgb(b*(.676*sun+side+.974*a+.376*d))
 const shade=Math.min(254,Math.floor(254*sun/(sun+side+.37)))
 return (shade<<24)|(blue<<16)|(green<<8)|red
}
export type View={
  x:number,y:number,ax:number,bx:number,cx:number,ay:number,by:number,cy:number
}
export function sweep(w:number,h:number,heights:Float32Array,points:Float32Array,view:View,lit?:Uint32Array,front?:Uint32Array,back?:Uint32Array){
 const {x,y,ax,bx,cx,ay,by,cy}=view
 const skip=lit?.025:.045
 for(let t=0,i=0;i<points.length;i+=9,t++){
   const a=points[i],ah=points[i+1],az=points[i+2],b=points[i+3],bh=points[i+4],bz=points[i+5],c=points[i+6],ch=points[i+7],cz=points[i+8]
   const x0=x+ax*a+bx*ah+cx*az,x1=x+ax*b+bx*bh+cx*bz,x2=x+ax*c+bx*ch+cx*cz
   const left=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),right=Math.min(w-1,Math.floor(Math.max(x0,x1,x2)))
   if(right<left)continue
   const y0=y+ay*a+by*ah+cy*az,y1=y+ay*b+by*bh+cy*bz,y2=y+ay*c+by*ch+cy*cz
   const top=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),bottom=Math.min(h-1,Math.floor(Math.max(y0,y1,y2)))
   if(bottom<top)continue
   const abx=x1-x0,aby=y1-y0,acx=x2-x0,acy=y2-y0
   const det=abx*acy-acx*aby
   if(Math.abs(det)<skip)continue
   const dx=acy/det,dy=-acx/det,ex=-aby/det,ey=abx/det
   const shade=lit?(det<0?front![t]:back![t]):0
   const rise=bh-ah,ramp=ch-ah
   for(let py=top;py<=bottom;py++){
     let k=py*w+left
     let u=(left-x0)*dx+(py-y0)*dy,v=(left-x0)*ex+(py-y0)*ey
     for(let px=left;px<=right;px++,k++,u+=dx,v+=ex){
       if(u<-.000001||v<-.000001||u+v>1.000001)continue
       const height=ah+rise*u+ramp*v
       if(height+.000012<heights[k])continue
       heights[k]=height
       if(lit)lit[k]=shade
     }
   }
 }
}

function shadowMap(points:Float32Array){
 const grid=new Float32Array(shadowWidth*shadowWidth)
 grid.fill(-2)
 const k=shadowScale
 sweep(shadowWidth,shadowWidth,grid,points,{x:shadowWidth/2,y:shadowWidth/2,ax:k,bx:k*sx,cx:0,ay:0,by:k*sz,cy:k})
 return grid
}

function illuminate(px:Uint8ClampedArray,heights:Float32Array,w:number,h:number,p:Position,shadow:Float32Array,fine:boolean){
 const k=shadowScale,stride=shadowWidth,sc=stride/2
 const sin=Math.sin(p.pitch),cos=Math.cos(p.pitch),sa=Math.sin(p.angle),ca=Math.cos(p.angle),inv=1/p.scale
 const rx=ca*inv,rz=-sa*inv,hx=sa*cos/sin+sx,hz=ca*cos/sin+sz
 for(let y=0,o=0;y<h;y++){
   const row=(y-h*.5+.5)*inv/sin
   let x=p.cx-rx*(w*.5-.5)+row*sa,z=p.cz-rz*(w*.5-.5)+row*ca
   for(let j=0;j<w;j++,x+=rx,z+=rz,o++){
     const height=heights[o]
     const tx=sc+k*(x+hx*height),tz=sc+k*(z+hz*height)
     const index=o*4
     const u=Math.floor(tx),v=Math.floor(tz),a=px[index+3]
     const land=a===255
     let occlusion=0
     if(u>=1&&u<stride-2&&v>=1&&v<stride-2){
       const s=v*stride+u
       const bias=height+(land?.06:.117)
       if(!fine)occlusion=shadow[s]>bias?1:0
       else{
         const fx=tx-u,fy=tz-v
         occlusion=(Number(shadow[s]>bias)*(1-fx)+Number(shadow[s+1]>bias)*fx)*(1-fy)
           +(Number(shadow[s+stride]>bias)*(1-fx)+Number(shadow[s+stride+1]>bias)*fx)*fy
         if(land&&occlusion>.05&&occlusion<.95){
           occlusion=occlusion*.8+.05*(Number(shadow[s-1]>bias)+Number(shadow[s-stride]>bias)+Number(shadow[s+2]>bias)+Number(shadow[s+2*stride]>bias))
         }
       }
     }
     const penumbra=occlusion*(land?.369:a*.00208)
     const haze=Math.min(1,Math.max(0,(-20-cos*row-height/sin)/129))
     const fog=haze*haze*(3-2*haze)
     px[index]=px[index]*(land?.998:1)*(1-penumbra*1.03)*(1-fog)+245*fog
     px[index+1]=px[index+1]*(land?1.014:1)*(1-penumbra*.9)*(1-fog)+244*fog
     px[index+2]=px[index+2]*(land?.954:1)*(1-penumbra*.733)*(1-fog)+223*fog
     px[index+3]=255
   }
 }
}


/** Project the same letterpress used by the GPU into the visible portions of
 * the shop signs. Depth-test individual texels, including against the trees. */
function lettering(signs:Billboard[],tiles:ImageData,view:View,px:Uint8ClampedArray,depth:Float32Array,w:number,h:number){
 const project=([x,y,z]:Vec)=>[view.x+view.ax*x+view.bx*y+view.cx*z,view.y+view.ay*x+view.by*y+view.cy*z]
 const bitmap=tiles.data,width=tiles.width,cell=tiles.height/Math.max(1,signs.length)
 for(const [n,b] of signs.entries()){
   const pts=b.corners.map(project)
   const [[x0,y0],[x1,y1],,[x3,y3]]=pts
   const dx=x1-x0,dy=y1-y0,ky=y3-y0
   if(Math.abs(dx)<1||Math.abs(ky)<1)continue
   const left=Math.max(0,Math.ceil(Math.min(x0,x1))),right=Math.min(w-1,Math.floor(Math.max(x0,x1)))
   const low=b.corners[0][1],height=b.corners[3][1]-low
   for(let x=left;x<=right;x++){
     const u=(x-x0)/dx
     const base=y0+u*dy
     const start=Math.max(0,Math.ceil(base+ky)),end=Math.min(h-1,Math.floor(base))
     for(let y=start;y<=end;y++){
       const k=y*w+x,v=Math.max(0,Math.min(1,(y-base)/ky))
       if(depth[k]>low+v*height+.055)continue
       const a=Math.round(u*(width-1)),t=Math.round((1-v)*(cell-1))+n*cell
       const s=4*(t*width+a)
       px[4*k]=bitmap[s];px[4*k+1]=bitmap[s+1];px[4*k+2]=bitmap[s+2]
     }
   }
 }
}

export function softwareTown(canvas:HTMLCanvasElement,geometry:BufferGeometry,land:HTMLCanvasElement,extent:number,labels:HTMLCanvasElement,signs:Billboard[]){
 const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
 if(!ctx)throw new Error('浏览器无法显示园区图')
 const tiles=labels.getContext('2d')!.getImageData(0,0,labels.width,labels.height)
 const points=geometry.getAttribute('position').array as Float32Array
 const tones=geometry.getAttribute('color').array as Float32Array
 const normals=geometry.getAttribute('normal').array as Float32Array
 const front=new Uint32Array(points.length/9),back=new Uint32Array(front.length)
 for(let i=0,j=0;i<points.length;i+=9,j++){
   const x=normals[i],y=normals[i+1],z=normals[i+2],r=tones[i],g=tones[i+1],b=tones[i+2]
   front[j]=pigment(x,y,z,r,g,b)
   back[j]=pigment(-x,-y,-z,r,g,b)
 }
 const shadow=shadowMap(points)
 let depths=new Float32Array(0)
 canvas.dataset.engine='software'
 return function drawSoftware(p:Position,fine:boolean){
   const w=canvas.width,h=canvas.height,k=p.scale
   const cos=Math.cos(p.pitch),sin=Math.sin(p.pitch),ca=Math.cos(p.angle),sa=Math.sin(p.angle)
   const view={ax:ca*k,bx:0,cx:-sa*k,ay:sa*sin*k,by:-cos*k,cy:ca*sin*k,
     x:(w-1)*.5-k*(p.cx*ca-p.cz*sa),y:(h-1)*.5-k*sin*(p.cx*sa+p.cz*ca)}
   if(depths.length<w*h)depths=new Float32Array(w*h)
   depths.fill(shadowFloor,0,w*h)
   ctx.resetTransform()
   ctx.fillStyle='#e8efda';ctx.fillRect(0,0,w,h)
   ctx.imageSmoothingEnabled=true
   ctx.imageSmoothingQuality=fine?'medium':'low'
   ctx.setTransform(view.ax,view.ay,view.cx,view.cy,view.x+.5,view.y+.5+shadowFloor*view.by)
   ctx.drawImage(land,-extent/2,-extent/2,extent,extent)
   ctx.resetTransform()
   const pixels=ctx.getImageData(0,0,w,h)
   const rgba=new Uint32Array(pixels.data.buffer)
   sweep(w,h,depths,points,view,rgba,front,back)
   illuminate(pixels.data,depths,w,h,p,shadow,fine)
   lettering(signs,tiles,view,pixels.data,depths,w,h)
   ctx.putImageData(pixels,0,0)
 }
}
