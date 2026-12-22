import {blockStreet,bridgeZ,checkSide,gateX,gridZ,loop,pass,riverside,slope,street,streetJunction} from './plan.ts'
import type {Bank,Parcel,Point2,Table} from './plan.ts'
type C=CanvasRenderingContext2D
type Road={path:Point2[],width:number,main:boolean}
type Junction={p:Point2,width:number,axis:number,side:Bank,outer:boolean}
const asphalt='#879892', curb='#eeeace'
const banks:Bank[]=[-1,1]
export const strips=[-46.2,-15.65,17.2,46.85]
const samples=Array.from({length:433},(_,i)=>-108+.5*i)
const core=(station:number)=>Math.abs(station)<24
const laneWidth=(station:number)=>core(station)?4.23:3.61
const boundaries=(side:Bank)=>({outer:(z:number)=>street(side,z),inner:(z:number)=>riverside(side,z)})
const roads:Road[]=[]
const junctions:Junction[]=[]
function line(path:Point2[],width:number,main=false){roads.push({path,width,main})}
for(const bank of banks){
  const {outer,inner}=boundaries(bank)
  line(samples.map(z=>[inner(z),z]),4.08,true)
  line(samples.map(z=>[outer(z),z]),3.78)
  for(const station of strips){
    const x=bank*136
    const p=streetJunction(bank,station)
    line([p,[x,gridZ(bank,x,station)]],laneWidth(station),core(station))
    for(const out of [true,false]){
      junctions.push({p:streetJunction(bank,station,out),axis:Math.atan(slope(bank)),side:bank,width:laneWidth(station),outer:out})
    }
  }
}
line([[pass(bridgeZ),bridgeZ],[loop(bridgeZ),bridgeZ]],5.21,true)
export function onRoad(x:number,z:number,d=0){
  const k=checkSide(x)
  if(Math.abs(x-riverside(k,z))<2.65+d||Math.abs(x-street(k,z))<2.62+d)return true
  if(Math.abs(z-bridgeZ)<3.04+d&&x>=pass(z)-d&&x<=loop(z)+d)return true
  if((x-riverside(k,z))*k>=0&&strips.some(v=>Math.abs(z-gridZ(k,x,v))<laneWidth(v)/2+.73+d))return true
  return false
}
export function gateArea(l:Parcel){
  const k=checkSide(l.x),advance=(gridZ(k,l.x,blockStreet(l))-l.z)*Math.cos(l.yaw)
  return {x:gateX(l),end:advance-laneWidth(blockStreet(l))/2,width:l.kind==='park'?3.96:l.kind==='provider'?6.7:5.16}
}
function roadway(c:C,r:Road,pad:number,ink:string){
  c.beginPath()
  for(const p of r.path)c.lineTo(...p)
  c.lineWidth=r.width+pad;c.strokeStyle=ink;c.stroke()
}
function at(c:C,x:number,z:number,a:number,draw:()=>void){
  c.save();c.translate(x,z);c.rotate(a)
  draw();c.restore()
}
function walk(c:C,x:number,z:number,angle:number,w:number){
  at(c,x,z,angle,()=>{
    c.fillStyle='#faf5d8'
    const n=Math.round((w-.25)/.46)
    for(let j=0;j<n;j++)c.fillRect(-.74,(j+.12)*(w-.36)/n-w/2+.16,1.48,.23)
    c.fillRect(-1.13,-w/2+.25,.117,w/2-.37)
    c.fillRect(1.03,.11,.117,w/2-.39)
  })
}
function corner(c:C,j:Junction){
  const [x,z]=j.p
  // Crisp, radius-cut curb returns in local crossing coordinates.
  const tangent=j.outer?-slope(j.side):(riverside(j.side,z+.1)-riverside(j.side,z-.1))*5
  at(c,x,z,j.axis,()=>{
    const cant=Math.tan(Math.atan(tangent)+j.axis)
    c.transform(1,0,cant,1,0,0)
    for(const horizontal of j.outer?banks:[j.side])for(const vertical of banks){
      c.save();c.scale(horizontal,vertical)
      const radius=1.63,dx=(j.outer?1.89:2.04)*Math.sqrt(1+cant*cant),dy=j.width/2
      c.translate(dx+radius,dy+radius)
      c.beginPath();c.moveTo(-radius-1,-radius-1);c.lineTo(0,-radius-1);c.lineTo(0,-radius)
      c.arc(0,0,radius,-Math.PI/2,-Math.PI,true)
      c.lineTo(-radius-1,0);c.closePath();c.fillStyle=asphalt;c.fill()
      c.beginPath();c.arc(0,0,radius,-Math.PI/2,-Math.PI,true)
      c.lineWidth=.156;c.strokeStyle='#ebe9ce';c.stroke()
      c.restore()
    }
    c.beginPath();c.fillStyle=asphalt
    c.fillRect(-1.65,-j.width*.5,3.3,j.width)
    c.fillRect(j.outer?-2:j.side===1?-.27:-2,-j.width*.5+.37,j.outer?4:2.27,j.width-.74)
    c.fillRect(-.16,-3.6,.32,7.2)
  })
}
function driveway(c:C,l:Parcel){
  const a=gateArea(l)
  const edge=l.d/2,start=edge-.87
  at(c,l.x,l.z,-l.yaw,()=>{
    c.translate(a.x,0)
    const w=a.width/2
    for(const [color,extra] of [['#eff0d4',.22],['#b2bab0',0]] as const){
      const half=w+extra
      c.fillStyle=color;c.beginPath()
      c.moveTo(-half,start)
      c.lineTo(half,start);c.lineTo(half,a.end-1.2)
      c.quadraticCurveTo(half,a.end+.08,half+1.65,a.end+.09)
      c.lineTo(half+1.55,a.end+.29);c.lineTo(-half-1.55,a.end+.29);c.lineTo(-half-1.65,a.end+.09)
      c.quadraticCurveTo(-half,a.end+.08,-half,a.end-1.2);c.closePath();c.fill()
    }
    c.fillStyle='#fffcdb'
    c.fillRect(-w+.23,a.end-.54,w-.45,.16)
    if(a.end>edge+1.8)c.fillRect(-.058,edge,.116,a.end-edge-.64)
    for(let i=0;i<6;i++)c.fillRect(-w+.18+i*(a.width-.25)/6,edge-.46,(a.width-.27)/6-.16,.28)
  })
}
export function paintRoads(c:C){
  c.save();c.lineJoin='round';c.lineCap='butt'
  for(const [padding,color] of [[2.39,'#839e76'],[1.66,'#a9ae87'],[1.42,curb],[.16,'#798d81'],[0,asphalt]] as const)
    for(const r of roads)roadway(c,r,padding,color)
  for(const road of roads)roadway(c,road,-.4,'#e7e6d2')
  for(const road of roads)roadway(c,road,-.63,asphalt)
  // The edge stripes stop where roads join. Lanes meet only at a node.
  for(const j of junctions){
    const [x,z]=j.p
    c.beginPath();c.arc(x,z,2.27,0,7);c.fillStyle=asphalt;c.fill()
  }
  for(const r of roads){
    c.setLineDash(r.main?[1.39,1.08]:[1.08,1.24])
    roadway(c,r,.138-r.width,r.main?'#fff3bf':'#faf9e1')
  }
  c.setLineDash([])
  for(const j of junctions){
    const [x,z]=j.p
    corner(c,j)
    if(j.outer||j.width<4)continue
    const k=j.side,az=j.axis
    // Zebra on the branch, away from the radius of the main carriageway.
    at(c,x,z,az,()=>{
      c.fillStyle=asphalt;c.fillRect(k*4.64-1.24,-.13,2.49,.26)
    })
    walk(c,x+k*4.64*Math.cos(az),z+k*4.64*Math.sin(az),az,j.width)
  }
  for(const k of banks){
    const x=riverside(k,bridgeZ),z=bridgeZ
    const bearing=(riverside(k,z+1)-riverside(k,z-1))/2
    at(c,x,z,0,()=>{
      c.transform(1,0,bearing,1,0,0)
      c.fillStyle=asphalt;c.fillRect(k>0?-2.04:-.12,-2.57,2.16,5.14)
      c.fillRect(-.24,-3.39,.48,6.78)
    })
    const w=z+4.59*k
    walk(c,riverside(k,w),w,Math.atan2(2,riverside(k,w+1)-riverside(k,w-1)),4.08)
  }
  c.restore()
}
export function paintEntrances(c:C,t:Table){
  for(const l of t.lots)if(l.org)driveway(c,l)
}
export type Vehicle={x:number,z:number,yaw:number}
export function onLane(k:Bank,station:number,x:number,dir:Bank):Vehicle{
  const yaw=Math.PI/2-Math.atan(slope(k))
  const z=gridZ(k,x,station)+dir*laneWidth(station)*.236
  return {x,z,yaw:yaw+(dir===1?0:Math.PI)}
}
export function onQuay(k:Bank,z:number,dir:Bank):Vehicle{
  const yaw=Math.atan2(riverside(k,z+1)-riverside(k,z-1),2)
  return {x:riverside(k,z)-dir*.93,z,yaw:yaw+(dir===1?0:Math.PI)}
}
