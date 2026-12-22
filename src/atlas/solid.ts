import * as T from 'three'
import { seed } from '../model/bank.ts'
import type { Site } from './plan.ts'

type Vec=[number,number,number]
const cache=new Map<string,T.Color>()
const circle=Math.PI*2
const paint=(color:string)=>{
  if(!cache.has(color))cache.set(color,new T.Color(color))
  return cache.get(color)!
}
type Basis={x:number,y:number,z:number,c:number,s:number}
export type Billboard={corners:Vec[],text:string,back:string,ink:string}
export class Solid {
  private xyz:number[]=[]
  private colors:number[]=[]
  private m:Basis={x:0,y:0,z:0,c:1,s:0}
  signs:Billboard[]=[]
  contact:{x:number,z:number,w:number,d:number,yaw:number,intensity:number}[]=[]
  pad(x:number,z:number,w:number,d:number,intensity=.62){
    const [X,_,Z]=this.point(x,0,z)
    this.contact.push({x:X,z:Z,w,d,intensity,yaw:Math.atan2(this.m.s,this.m.c)})
  }
  random:()=>number
  constructor(s=22){this.random=seed(s)}
  point(x:number,y:number,z:number):Vec{
    const {c,s}=this.m
    return [this.m.x+c*x+s*z,this.m.y+y,this.m.z+c*z-s*x]
  }
  at(x:number,y:number,z:number,yaw:number,op:()=>void){
    const prior=this.m
    const [X,Y,Z]=this.point(x,y,z)
    const c=Math.cos(yaw),s=Math.sin(yaw)
    this.m={x:X,y:Y,z:Z,c:prior.c*c-prior.s*s,s:prior.s*c+prior.c*s}
    op()
    this.m=prior
  }
  lot(l:Site,op:()=>void){this.at(l.x,0,l.z,l.yaw,op)}
  tri(a:Vec,b:Vec,c:Vec,tone:string,intensity=1){
    this.xyz.push(...this.point(...a),...this.point(...b),...this.point(...c))
    const col=paint(tone),r=col.r*intensity,g=col.g*intensity,blue=col.b*intensity
    this.colors.push(r,g,blue,r,g,blue,r,g,blue)
  }
  quad(a:Vec,b:Vec,c:Vec,d:Vec,tone:string,intensity=1){
    this.tri(a,b,c,tone,intensity);this.tri(c,d,a,tone,intensity)
  }
  slab(x:number,z:number,w:number,d:number,y:number,tone:string,intensity=1){
    const xs=x-w/2,xe=x+w/2,zs=z-d/2,ze=z+d/2
    this.quad([xs,y,zs],[xs,y,ze],[xe,y,ze],[xe,y,zs],tone,intensity)
  }
  /** Centered footprint. Vertical arguments are foundation elevation & height. */
  block(x:number,z:number,w:number,d:number,y:number,h:number,tone:string,f=1,bottom=false){
    const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2,b=y+h
    const a:Vec=[x0,y,z1],e:Vec=[x1,y,z1],k:Vec=[x1,y,z0],l:Vec=[x0,y,z0]
    const aa:Vec=[x0,b,z1],ee:Vec=[x1,b,z1],kk:Vec=[x1,b,z0],ll:Vec=[x0,b,z0]
    this.quad(a,e,ee,aa,tone,f)
    this.quad(e,k,kk,ee,tone,f*.96)
    this.quad(k,l,ll,kk,tone,f*.94)
    this.quad(l,a,aa,ll,tone,f*.97)
    this.quad(aa,ee,kk,ll,tone,f*1.02)
    if(bottom)this.quad(a,l,k,e,tone,f*.55)
  }
  cylinder(x:number,z:number,r:number,h:number,y:number,col:string,segments=12,top=r,cap=true){
    const pos=(i:number,hi:boolean):Vec=>{
      const p=i/segments*circle
      return [x+Math.cos(p)*(hi?top:r),y+(hi?h:0),z+Math.sin(p)*(hi?top:r)]
    }
    for(let i=0;i<segments;i++){
      const a=pos(i,false),b=pos(i+1,false),c=pos(i+1,true),d=pos(i,true)
      if(top>.001)this.quad(b,a,d,c,col)
      else this.tri(b,a,d,col)
      if(cap&&top>.001)this.tri(d,c,[x,y+h,z],col)
    }
  }
  beam(a:Vec,b:Vec,size:number,col:string){
    const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2]
    const l=Math.sqrt(dx*dx+dz*dz)
    if(l<.0001){this.block(a[0],a[2],size,size,Math.min(a[1],b[1]),Math.abs(dy),col);return}
    const len=Math.sqrt(l*l+dy*dy)
    const x=-dz/l*size*.5,z=dx/l*size*.5
    const ux=-dx/l*dy/len*size*.5,uz=-dz/l*dy/len*size*.5,uy=l/len*size*.5
    const corners=(p:Vec)=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([u,v]):Vec=>[p[0]+u*x+v*ux,p[1]+v*uy,p[2]+u*z+v*uz])
    const r=corners(a),s=corners(b)
    for(let k=0;k<4;k++)this.quad(r[k],s[k],s[(k+1)%4],r[(k+1)%4],col)
  }
  sign(x:number,z:number,w:number,y:number,h:number,text:string,back='#145748',ink='#fff5ce'){
    const corners:Vec[]=[[x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z]]
    this.signs.push({text,back,ink,corners:corners.map(c=>this.point(...c))})
  }
  mesh(){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(this.xyz,3))
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colors,3))
    geo.computeVertexNormals()
    const material=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
    const mesh=new T.Mesh(geo,material)
    mesh.castShadow=mesh.receiveShadow=true
    this.xyz=[];this.colors=[]
    return mesh
  }
  labels(){
    const size=512,height=128
    const rows=this.signs.length
    const el=document.createElement('canvas')
    el.width=size;el.height=height*Math.max(1,rows)
    const c=el.getContext('2d')!
    const xyz:number[]=[],uv:number[]=[]
    this.signs.forEach((s,i)=>{
      c.fillStyle=s.back;c.fillRect(0,i*height,size,height)
      c.fillStyle=s.ink
      c.font='650 '+Math.min(78,423/s.text.length)+'px "Noto Sans SC Variable","Microsoft YaHei",sans-serif'
      c.textAlign='center';c.textBaseline='middle'
      c.fillText(s.text,size/2,height*(i+.5))
      c.strokeStyle=s.ink;c.globalAlpha=.53;c.lineWidth=2.5;c.strokeRect(9,i*height+9,size-18,height-18);c.globalAlpha=1
      const us=[0,1,1,0],vs=[1,1,0,0]
      for(const j of [0,1,2,2,3,0]){
        xyz.push(...s.corners[j]);uv.push(us[j],1-(i+vs[j])/rows)
      }
    })
    const tex=new T.CanvasTexture(el)
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    return new T.Mesh(geo,new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}))
  }
}
