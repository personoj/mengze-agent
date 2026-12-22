import * as T from 'three'
import {seed} from '../model/bank.ts'
import { breadth, offsetAvoidingLot, place, river, riverside, gateX, bridgeZ } from './plan.ts'
import type {Parcel, Table,Point2} from './plan.ts'
import {Solid} from './solid.ts'
import {onRoad,paintRoads,paintEntrances,gateArea} from './lanes.ts'
type C=CanvasRenderingContext2D
const length=208
const half=length/2
const res=2820
const px=res/length
const tau=Math.PI*2
const shadow='#254833'
const randomPoint=(n:number,r:()=>number)=>(r()-.5)*n
function poly(c:C,path:Point2[],fill?:string,line?:string,width=1){
  c.beginPath()
  for(const p of path)c.lineTo(p[0],p[1])
  if(fill){c.closePath();c.fillStyle=fill;c.fill()}
  if(line){c.lineWidth=width;c.strokeStyle=line;c.stroke()}
}
function rect(c:C,x:number,z:number,w:number,d:number,color:string,r=0){
  c.fillStyle=color
  if(r){c.beginPath();c.roundRect(x-w/2,z-d/2,w,d,r);c.fill()}
  else c.fillRect(x-w/2,z-d/2,w,d)
}
function shadowAt(c:C,x:number,z:number,w:number,h:number,a:number,color=shadow){
  c.save();c.translate(x,z);c.scale(w,h)
  c.globalAlpha=a
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,color);g.addColorStop(.63,color+'66');g.addColorStop(1,color+'00')
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
const range=Array.from({length:433},(_,i)=>-108+.5*i)
const curve=(f:(z:number)=>number):Point2[]=>range.map(z=>[f(z),z])
function irrigation(c:C,r:()=>number){
  rect(c,0,0,length,length,'#c3d29a')
  // Patterned parcels with hedges, furrows, access paths and patches of silt.
  c.save();c.rotate(-.32)
  for(let i=-8;i<8;i++){
    const x=i*18
    let z=-149+r()*9
    while(z<151){
      const d=7+r()*15,tint=['#a3c489','#bbd699','#cfce8f','#9cb986','#d8d4a6','#91b686'][Math.floor(r()*6)]
      rect(c,x,z+d/2,17.45,d-.54,tint,.53)
      c.save();c.translate(x,z+d/2)
      for(let k=0;k<d-.8;k+=.35+r()*.32)rect(c,0,k-d/2+.35,16.89,.17,r()<.4?'#f7ede834':'#41854b20')
      for(let j=0;j<410;j++){
        rect(c,randomPoint(17,r),randomPoint(d,r),.1+r()*.4,.08+r()*.26,r()<.46?'#466c361f':'#fffcc134')
      }
      c.restore()
      z+=d
    }
  }
  c.restore()
  for(let i=0;i<330;i++){
    const x=randomPoint(167,r),z=randomPoint(159,r)
    shadowAt(c,x,z,2+r()*13,3+r()*18,.16+r()*.42,r()<.53?'#438568':'#dfe7a8')
  }
  for(let i=0;i<5400;i++){
    const x=randomPoint(152,r),z=randomPoint(152,r)
    rect(c,x,z,.1+r()*.87,.12+r()*.28,r()<.6?'#e6dcab5c':'#61976860')
  }
  for(const [dx,color,width] of [[4,'#a0b580',4.7],[2.2,'#d4d09d',.46],[1.6,'#ece2bf',.7],[.64,'#abbd8e',1.2],[.11,'#6e9471',.54]] as const)
    for(const k of [-1,1])poly(c,curve(z=>river(z)+k*(breadth(z)+dx)),undefined,color,width)
  c.save()
  const left=curve(z=>river(z)-breadth(z))
  const right=curve(z=>river(z)+breadth(z))
  poly(c,[...left,...right.reverse()],'#6fbcaa')
  c.clip()
  // A broken reflection is baked on the water; the sun flecks move separately.
  for(let z=-80;z<82;z+=.12){
    const mid=river(z),dist=breadth(z)
    const g=c.createLinearGradient(mid-dist,0,mid+dist,0)
    g.addColorStop(0,'#287b69');g.addColorStop(.12,'#569d8a');g.addColorStop(.31,'#67aa99')
    g.addColorStop(.65,'#82c4b0');g.addColorStop(.91,'#629c89');g.addColorStop(1,'#43816f')
    c.fillStyle=g;c.fillRect(mid-18,z,36,.31)
  }
  for(let i=0;i<5700;i++){
    const z=randomPoint(155,r),x=river(z)+randomPoint(2*breadth(z),r)
    rect(c,x,z,.09+r()**2*1.96,.03+r()*.13,r()<.4?'#bff3cb58':'#27777e30')
  }
  for(let j=0;j<800;j++){
    const z=randomPoint(148,r),k=r()<.5?-1:1,x=river(z)+k*(breadth(z)-r()**2*1.71)
    rect(c,x,z,.13+r()*.32,.01+r()*.64,r()<.6?'#b4d69142':'#294d3969')
  }
  c.restore()
}
function embankment(c:C,r:()=>number){
  // Narrow paths follow the water instead of sharing the freight lanes.
  for(const k of [-1,1]){
    const promenade=curve(z=>river(z)+k*(breadth(z)+1.83))
    poly(c,promenade,undefined,'#89a885',2.4)
    poly(c,promenade,undefined,'#6e9273',1.34)
    poly(c,promenade,undefined,'#dedabb',1.15)
    poly(c,promenade,undefined,'#eee2be',.6)
    for(let i=-72;i<72;i+=.88){
      const x=river(i)+k*(breadth(i)+1.83)
      rect(c,x,i,1.05,.07,'#aea78788')
    }
    for(let i=0;i<720;i++){
      const z=(r()-.5)*139,x=river(z)+k*(breadth(z)+.17+r()*.55)
      rect(c,x,z,.16+r()*.45,.07+r()*.19,r()<.6?'#f3df9d73':'#627b496b')
    }
  }
}
function paved(c:C,l:Parcel,r:()=>number){
  const {x,z,yaw,w,d}=l
  c.save();c.translate(x,z);c.rotate(-yaw)
  rect(c,0,0,w+2.34,d+2.71,'#86a171',1.6)
  rect(c,0,0,w+1.13,d+1.17,'#f7e6bd',1.24)
  rect(c,0,0,w+.65,d+.7,'#799185',1.17)
  rect(c,0,0,w+.32,d+.41,'#d6d4b9',1.13)
  rect(c,0,0,w-.57,d-.58,'#d4d6c1',1.13)
  if(l.kind==='proposal'){
    rect(c,0,0,w-.4,d-.4,'#dcd6b6',1.1)
    for(let i=0;i<13;i++)rect(c,0,-6.4+i*1.12,w-.8,.073,'#a884582f')
    c.setLineDash([.92,.66]);c.strokeStyle='#b1854d';c.lineWidth=.18
    c.strokeRect(-w/2+1,-d/2+1,w-2,d-2);c.setLineDash([])
  }else{
    for(let i=-w/2+1;i<w/2;i+=1.67)if(Math.abs(gateX(l)-i)>gateArea(l).width/2)rect(c,i,d*.5-1.76,.071,2.35,'#fffdf0')
    rect(c,-.8,d*.5-2.95,w-2.6,.089,'#fffef2')
    for(let i=0;i<520;i++)rect(c,randomPoint(w-.5,r),randomPoint(d-.4,r),.18,.1,r()<.5?'#62776b22':'#fffefd35')
    const depth=l.kind==='provider'?14:10
    shadowAt(c,0,-.7,w*.68,depth*1.05,.41,'#394940')
    shadowAt(c,0,-1.8,w*.6,depth*.75,.25,'#312d24')
  }
  c.restore()
}
export function makeGround(t:Table,s:Solid){
  const r=seed(771+t.seed)
  const el=document.createElement('canvas')
  el.width=el.height=res
  const c=el.getContext('2d',{alpha:false})!
  c.scale(px,px);c.translate(half,half)
  irrigation(c,r);embankment(c,r);paintRoads(c)
  for(const l of t.lots)if(l.org)paved(c,l,r)
  paintEntrances(c,t)
  vegetation(t,s,c)
  for(const p of s.contact){
    const {w,d}=p
    c.save();c.translate(p.x,p.z);c.rotate(-p.yaw)
    for(let q=0;q<7;q++){
      const pad=(q+.243)*.083
      c.globalAlpha=p.intensity*(.32-q*.035)
      rect(c,0,0,w+pad*2,d+pad*2,'#243934',pad+.09)
    }
    c.restore()
  }
  const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
  const land=new T.Mesh(new T.PlaneGeometry(length,length),new T.MeshLambertMaterial({map:tex}))
  land.position.y=-.049;land.rotation.x=-Math.PI/2
  land.receiveShadow=true
  return land
}

const leafColors=['#1b7160','#327d54','#4a9170','#749647','#679746','#448361','#43876a','#3f9071','#306e50','#86a653','#caa145','#e6a843','#d59a3e']
const rock=['#c4b884','#9a9876','#c2c3a2','#dece9f']
const band=Array.from({length:8},(_,i)=>tau*i/8)
function canopy(s:Solid,x:number,z:number,y:number,w:number,h:number,color:string){
  type V=[number,number,number]
  const r=s.random
  const bottom:V=[x,y-.87*h,z],top:V=[x+w*(r()-.5)*.34,y+h,z+w*(r()-.5)*.36]
  const lower=band.map((a):V=>[x+Math.cos(a)*w*(.81+r()*.17),y-(r()*.28+.11)*h,z+Math.sin(a)*w*(.81+r()*.17)])
  const upper=band.map((a):V=>[x+Math.cos(a+.4)*w*(.59+r()*.28),y+h*(.36+r()*.41),z+Math.sin(a+.4)*w*(.58+r()*.32)])
  for(let i=0;i<band.length;i++){
    const n=(i+1)%band.length
    s.tri(lower[i],lower[n],bottom,color,.68+r()*.17)
    s.tri(upper[i],lower[n],lower[i],color,.73+r()*.21)
    s.tri(upper[i],upper[n],lower[n],color,.91+r()*.18)
    s.tri(upper[n],upper[i],top,color,.97+r()*.29)
  }
}
function tree(s:Solid,c:C,x:number,z:number,k:number,shade=-1,shrub=false){
  const r=s.random
  const h=(shrub?.21:1.48)*k
  const strong=shade<0?Math.floor(r()*leafColors.length):shade
  const col=leafColors[strong]
  shadowAt(c,x+.19*k,z-.24*k,2.1*k,1.65*k,.5)
  if(!shrub)s.cylinder(x,z,k*.125,h*1.11,.04,'#756c4d',6,.058)
  canopy(s,x,z,h+.62*k,k,(.79+r()*.72)*k,col)
  if(k>.68&&!shrub){
    const j=strong>=10?10+(strong+1)%3:(strong+1)%10
    const angle=r()*tau
    const groups=k>1.28?4:3
    for(let i=0;i<groups;i++){
      const a=angle+tau*i/groups,dx=Math.cos(a)*k,dz=Math.sin(a)*k
      const tuft=k*(.39+r()*.23)
      const reach=.52+.2*r()
      const newTone=r()<.71?col:leafColors[j]
      canopy(s,x+dx*reach,z+dz*reach,h+.16*k+r()*.54*k,tuft,tuft*(1.04+r()*.37),newTone)
      if(k>.97)s.beam([x,h*.4,z],[x+dx*reach*.85,h+.11*k,z+dz*reach*.85],k*.077,'#594e3c')
    }
    // Individual sprays break the faceted outline, especially at reading scale.
    for(let j=0;j<(k>1.19?31:17);j++){
      const a=r()*tau,depth=.29+.61*r(),y=h+.53*k+k*(1.35-depth)*r(),xx=x+Math.cos(a)*depth*k,zz=z+Math.sin(a)*depth*k
      const d=k*(.088+r()*.184)
      s.tri([xx-d,y-.1*k,zz+d*.65],[xx+d,y,zz-d*.5],[xx+d*.4,y+d,zz+.1*k],col,.69+r()*.82)
    }
  }
}
function vegetation(t:Table,s:Solid,c:C){
  const r=seed(11234+t.seed)
  const atRoad=(x:number,z:number)=>onRoad(x,z,.4)
  for(const k of [-1,1]){
    for(let z=-63;z<66;z+=r()*1.38+.17){
      const d=r()*.98-.32,x=river(z)+k*(breadth(z)+d)
      if(atRoad(x,z))continue
      if(d>.18&&r()<.86)tree(s,c,x,z,.28+r()*.89,Math.floor(r()*10),r()<.27)
      else{
        const col=rock[Math.floor(r()*4)]
        const w=r()*.49+.29
        s.cylinder(x,z,w,.06+w*.45,-.015,col,6,.52*w)
      }
      if(r()<.65)tree(s,c,x-k*.46,z+.5,.22+.38*r(),Math.floor(r()*8),true)
    }
  }
  // Lime and ginkgo avenues make the towpaths and block boundaries legible.
  for(const k of [-1,1] as const){
    for(let z=-61;z<61;z+=3.8+r()*.7){
      const x=riverside(k,z)+3.49*k
      if(Math.abs(z-bridgeZ)<5||onRoad(x,z,.72)||t.lots.some(l=>l.org&&offsetAvoidingLot(l,x,z,1.53)))continue
      tree(s,c,x,z,.61+r()*.44,r()<.18?11:3+Math.floor(r()*5))
      if(!onRoad(x,z+1.5,.5))tree(s,c,x,z+1.5,.45,5,true)
    }
    for(let z=-52;z<52;z+=2.2+r()){
      const x=river(z)+k*(breadth(z)+.3)
      if(Math.abs(z-bridgeZ)<4)continue
      if(r()<.44)tree(s,c,x,z,.68+r()*.53,Math.floor(r()*9),false)
    }
  }
  let placed=0
  const lanes=t.lots.map(l=>({...l,...{gate:gateArea(l)}}))
  for(let j=0;j<2300;j++){
    const x=randomPoint(160,r),z=randomPoint(146,r)
    if(Math.abs(x-river(z))<breadth(z)+3.12||onRoad(x,z,1)||lanes.some(l=>l.org&&(offsetAvoidingLot(l,x,z,2.13)||offsetAvoidingLot({...l,x:place(l,l.gate.x,l.gate.end-2)[0],z:place(l,l.gate.x,l.gate.end-2)[1],w:l.gate.width+2.4,d:12},x,z,1))))continue
    const probability=(Math.sin(x*.29+z*.38)+Math.sin(z*.44-x*.26)+Math.cos(z*.1+x*.31))*.14+.39
    if(r()>probability)continue
    const k=(.56+r()**.62*1.29)*(Math.abs(x)>54||Math.abs(z)>41?1.56:1)
    tree(s,c,x,z,k,Math.floor(r()*10.9),r()<.14);placed++
    if(placed>395)break
  }
  for(const l of t.lots){
    if(!l.org)continue
    const entrance=gateArea(l)
    for(let j=-l.w/2+.75;j<l.w/2;j+=1.43){
      if(Math.abs(j-entrance.x)<entrance.width/2+.87)continue
      const [x,z]=place(l,j,l.d/2+.98)
      if(!onRoad(x,z,.47))tree(s,c,x,z,.58+r()*.25,j<0?3:6,true)
    }
    for(let j=0;j<l.w;j+=2.8){
      const [x,z]=place(l,j-l.w/2,-l.d*.5-.89)
      if(atRoad(x,z))continue
      tree(s,c,x,z,.85+r()*.5,Math.floor(r()*12))
    }
    for(const side of [-1,1]){
      for(let j=0;j<l.d-1.12;j+=2.8){
        const [x,z]=place(l,side*(l.w/2+.65),j-l.d/2+.78)
        if(atRoad(x,z)||Math.abs(x-river(z))<breadth(z)+.8)continue
        tree(s,c,x,z,.71+r()*.7,Math.floor(r()*13))
      }
    }
  }
}
