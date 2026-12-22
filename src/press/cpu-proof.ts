import type {Mesh,Texture,OrthographicCamera} from 'three'

// The portable mode uses the actual folded mesh and two independently printed
// faces. A small lookup table describes the reflection of the studio strips.
const clamp=(v:number)=>v<0?0:v>1?1:v
const gauss=(n:number)=>Math.exp(-n*n)
const size=192
const softbox=new Float32Array(size*size)
for(let row=0,k=0;row<size;row++){
  const y=2*row/(size-1)-1
  for(let col=0;col<size;col++,k++){
    const x=2*col/(size-1)-1
    const top=gauss((y-.78)*4.2)*gauss((x+.16)*1.42)
    const edge=gauss((x-.79)*13.9)*gauss((y-.08)*1.54)
    const face=gauss((x+.48)*4.7)*gauss((y+.07)*1.12)
    const bottom=gauss((y+.46)*12)*gauss((x-.16)*2.2)
    softbox[k]=.13*top+.405*edge+.18*face+.045*bottom
  }
}
type Ink={source:Texture,version:number,picture?:ImageData}
function layer(ink:Ink){
 if(!ink.picture||ink.source.version!==ink.version){
   const art=ink.source.image as HTMLCanvasElement
   const canvas=document.createElement('canvas')
   canvas.width=840;canvas.height=1160
   const g=canvas.getContext('2d',{willReadFrequently:true})!
   g.imageSmoothingQuality='high'
   g.drawImage(art,0,0,canvas.width,canvas.height)
   ink.picture=g.getImageData(0,0,canvas.width,canvas.height)
   ink.version=ink.source.version
 }
 return ink.picture
}
export function dryProof(canvas:HTMLCanvasElement,mesh:Mesh,front:Texture,back:Texture){
 const ctx=canvas.getContext('2d',{willReadFrequently:true})
 if(!ctx)throw Error('预览画面不可用')
 const faces:Ink[]=[{source:front,version:-1},{source:back,version:-1}]
 const count=mesh.geometry.getAttribute('position').count
 const points=new Float32Array(count*5)
 let z=new Float32Array(0),frame:ImageData|undefined
 canvas.dataset.engine='software'
 return (camera:OrthographicCamera,fast:boolean)=>{
   const cssW=canvas.clientWidth,cssH=canvas.clientHeight
   if(!cssW||!cssH)return
   const density=fast?Math.min(.93,560/cssH):Math.min(2.2,1390/cssH)
   const w=Math.round(density*cssW),h=Math.round(density*cssH)
   if(!frame||frame.width!==w||frame.height!==h){
     canvas.width=w;canvas.height=h
     frame=ctx.createImageData(w,h)
     if(z.length<w*h)z=new Float32Array(w*h)
   }
   const pixels=frame.data
   pixels.fill(0);z.fill(-5,0,w*h)
   const f=w/(camera.right-camera.left)
   const geometry=mesh.geometry
   const pos=geometry.getAttribute('position').array
   const norms=geometry.getAttribute('normal').array
   const uv=geometry.getAttribute('uv').array
   const ids=geometry.index!.array
   mesh.updateMatrix()
   const r=mesh.matrix.elements
   for(let i=0,p=0,k=0,j=0;i<count;i++,p+=3,k+=5,j+=2){
     const x=pos[p],y=pos[p+1],d=pos[p+2],a=norms[p],b=norms[p+1],c=norms[p+2]
     const u=uv[j],v=1-uv[j+1],margin=Math.min(u,1-u)
     const xx=x*r[0]+y*r[4]+d*r[8],yy=x*r[1]+y*r[5]+d*r[9]+r[13]
     points[k]=(w-1)*.5+f*xx
     points[k+1]=(h-1)*.5-f*yy
     points[k+2]=x*r[2]+y*r[6]+d*r[10]
     let nx=a*r[0]+b*r[4]+c*r[8],ny=a*r[1]+b*r[5]+c*r[9],nz=a*r[2]+b*r[6]+c*r[10]
     if(nz<-.26){points[k+3]=.79;points[k+4]=0;continue}
     if(v<.04||v>.96)nx+=.11*Math.sin(u*167)
     if(Math.abs(v-.098)<.024)ny+=.21*Math.sin(v*615)*gauss((v-.098)*98)
     const length=1/Math.sqrt(nx*nx+ny*ny+nz*nz+.000001)
     nx*=length;ny*=length;nz*=length
     const facing=clamp(nz-.052*(nx*xx+ny*yy))
     const rx=clamp(.5+facing*nx+xx*.026),ry=clamp(.5+facing*ny+yy*.026)
     const rz=2*facing*nz-1
     const lamp=clamp(-.366*nx+.613*ny+.701*nz)
     const shine=softbox[Math.round(ry*(size-1))*size+Math.round(rx*(size-1))]
     const edge=clamp((.205-margin)*5)
     const trough=v>.87?.6*gauss((v-.934)*52):v<.15?gauss((v-.112)*245):0
     points[k+3]=Math.sqrt(Math.max(.2,.75+.36*lamp-.158*trough))
     points[k+4]=shine*clamp((rz+.34)*1.75)*(.63+.37*edge)+.054*(1-facing)**1.5+.004
   }
   for(const group of geometry.groups){
     const material=group.materialIndex??0
     const art=material===2?undefined:layer(faces[material])
     const width=art?.width??0,height=art?.height??0,src=art?.data
     for(let t=group.start;t<group.start+group.count;t+=3){
       const i=ids[t],j=ids[t+1],k=ids[t+2],s=i*5,b=j*5,c=k*5
       const x0=points[s],y0=points[s+1],x1=points[b],y1=points[b+1],x2=points[c],y2=points[c+1]
       const dx=x1-x0,dy=y1-y0,ex=x2-x0,ey=y2-y0
       const det=dx*ey-ex*dy
       if(material===2?Math.abs(det)<.002:det>-.002)continue
       const xMin=Math.max(0,Math.ceil(Math.min(x0,x1,x2))),xMax=Math.min(w-1,Math.floor(Math.max(x0,x1,x2)))
       const yMin=Math.max(0,Math.ceil(Math.min(y0,y1,y2))),yMax=Math.min(h-1,Math.floor(Math.max(y0,y1,y2)))
       if(xMax<xMin||yMax<yMin)continue
       const ux=ey/det,uy=-ex/det,vx=-dy/det,vy=dx/det
       for(let py=yMin;py<=yMax;py++){
         let offset=py*w+xMin,U=(xMin-x0)*ux+(py-y0)*uy,V=(xMin-x0)*vx+(py-y0)*vy
         for(let x=xMin;x<=xMax;x++,offset++,U+=ux,V+=vx){
           const A=1-U-V
           if(A<-.00002||U<-.00002||V<-.00002)continue
           const d=A*points[s+2]+U*points[b+2]+V*points[c+2]
           if(d<z[offset])continue
           z[offset]=d
           const gain=A*points[s+3]+U*points[b+3]+V*points[c+3]
           const shine=A*points[s+4]+U*points[b+4]+V*points[c+4]
           const index=offset*4
           pixels[index+3]=255
           if(!src){
             pixels[index]=213*gain;pixels[index+1]=179*gain;pixels[index+2]=116*gain
             continue
           }
           const u=clamp(uv[i*2]*A+uv[j*2]*U+uv[k*2]*V)
           const v=1-clamp(uv[i*2+1]*A+uv[j*2+1]*U+uv[k*2+1]*V)
           const tx=u*(width-1.001),ty=v*(height-1.001)
           const ix=tx|0,iy=ty|0,fx=tx-ix,fy=ty-iy,start=(ix+iy*width)*4
           const a0=(1-fx)*(1-fy),a1=fx*(1-fy),a2=(1-fx)*fy,a3=fx*fy
           const l=start+4*width
           for(let channel=0;channel<3;channel++){
             const shade=src[start+channel]*a0+src[start+4+channel]*a1+src[l+channel]*a2+src[l+4+channel]*a3
             const covered=shade*gain
             pixels[index+channel]=Math.sqrt(covered*covered+(channel===2?56720:61835)*shine*(1-.0017*shade))
           }
         }
       }
     }
   }
   ctx.putImageData(frame,0,0)
 }
}
