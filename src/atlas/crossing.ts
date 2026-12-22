import {Solid} from './solid.ts'
import {onLane,onQuay,strips} from './lanes.ts'
import {bridgeZ,river,breadth,pass,loop,streetJunction} from './plan.ts'
import type {Table,Point2} from './plan.ts'
import {truck,shades} from './industry.ts'
const {snow,oil,cream,steel,glass,brass,reed,iron,fog}=shades

function lamp(s:Solid,x:number,z:number,d:number){
  s.cylinder(x,z,.13,.48,.02,steel,6)
  s.cylinder(x,z,.056,2.46,.43,steel,6,.045)
  s.beam([x,2.85,z],[x+.46*d,3.25,z],.09,iron)
  s.block(x+.52*d,z,.61,.28,3.24,.12,cream)
  s.block(x+.51*d,z,.63,.3,3.35,.07,steel)
}
function bridge(s:Solid,animated=false){
  const z=bridgeZ
  const length=breadth(z)+.32,x=river(z),height=animated?2.32:.92
  s.at(x,0,z,0,()=>{
    const edge=length
    s.block(0,0,length*2,5.45,height-.56,.45,'#aec2b8')
    s.block(0,0,length*2+.13,5.23,height-.126,.17,'#83958f')
    for(let j=-length+.1;j<length;j+=2.3)s.slab(j+.55,0,1.11,.16,height+.07,'#fff1b1')
    for(const side of [-1,1]){
      const u=side*edge
      const a=side*(length+(animated?4.3:2.47))
      s.quad([u,height+.039,-2.61],[a,.02,-2.61],[a,.02,2.61],[u,height+.039,2.61],'#889890')
      s.beam([u,height+.11,.01],[u+1.06*side,height*.58+.045,.01],.135,'#fde9a1')
      s.block(side*length*.57,0,.67,4.96,.03,height-.47,fog)
      s.block(side*length*.57,0,1.23,5.46,height-.87,.41,fog)
      s.block(side*length*.57,0,1.44,5.8,.06,.23,steel)
      s.block(0,2.51*side,length*2+.07,.53,height-.09,.28,'#f6eacc')
      s.block(0,2.51*side,length*2+.08,.14,height+.76,.114,'#fff3cb')
      s.block(0,2.51*side,length*2+.09,.1,height+.47,.061,'#f2d7a8')
      for(let j=-length+.2;j<length;j+=.97)s.block(j,2.51*side,.121,.141,height+.15,.61,cream)
      for(const k of [-1,1]){
        s.beam([u,height+.11,2.5*k],[a,.081,2.5*k],.18,cream)
        s.beam([u,height+.81,2.5*k],[a,.73,2.5*k],.14,cream)
        s.tri([u,height,2.57*k],[a,0,2.57*k],[u,0,2.57*k],'#b2c6b3')
      }
      for(let j=-length+.67;j<length;j+=7.3)s.at(j,height,2.52*side,Math.PI*.5,()=>lamp(s,0,0,side))
    }
    if(!animated)s.at(0,height+.055,1.02,0,()=>truck(s,.8,0,Math.PI/2,brass,true))
  })
}
export function boat(s:Solid,z:number,color:string,local=false){
  const x=local?0:river(z)+.36
  const angle=local?0:Math.atan2(river(z+2)-river(z-2),4)
  s.at(x,0,z,angle,()=>{
    s.block(0,0,1.88,6.09,.06,.41,oil)
    s.block(0,0,1.93,6.12,.27,.12,brass)
    s.tri([-1,.52,3],[1,.52,3],[.06,.55,4.27],iron)
    for(const k of [-1,1]){
      s.quad([k,.51,3],[k*.89,.06,3],[.04,.1,3.67],[.06,.55,4.27],reed)
      s.block(k*.93,0,.09,6.2,.37,.25,cream)
      for(let j=0;j<4;j++)s.block(k,1.99-j*1.4,.13,.49,.11,.43,iron)
    }
    s.block(0,-2.18,1.53,1.45,.49,.71,cream)
    s.block(0,-1.5,1.47,.16,.91,.28,glass)
    s.block(0,-2.18,1.66,1.49,1.2,.15,'#ce6a3e')
    s.cylinder(.51,-2.24,.062,1.24,1.3,iron,6)
    s.block(0,.76,1.56,3.9,.49,.74,color)
    for(let j=0;j<8;j++)s.block(0,2.52-j*.48,1.59,.094,1.19,.11,'#8eb9a3')
    for(let i=0;i<(local?0:40);i++){
      const side=i%2?-1:1,u=i*.092
      s.slab(side*(1.02+.29*u+s.random()*.5),-2.71-u,.051+s.random()*.21,.23+s.random()*.54,.016,'#c2dfc9',.8+.19*s.random())
    }
  })
}
function lines(s:Solid,t:Table,animated=false){
  for(const l of t.lots){
    if(!l.org)continue
    s.lot(l,()=>{
      for(const side of [-1,1]){
        const x=side*l.w/2
        for(let i=0;i<l.d;i+=2.21)s.block(x,-l.d*.5+i,.21,.21,.04,.89,cream)
        s.block(x,0,.084,l.d,.7,.11,cream)
        s.block(x,0,.18,l.d,.05,.38,'#808d80')
        lamp(s,x*.82,l.d/2-1.71,-side)
      }
      s.block(0,-l.d/2,l.w,.18,.02,.71,cream)
    })
  }
  if(!animated)for(const [pos,c] of [[onLane(-1,17.2,-25.3,1),brass],[onLane(-1,-15.65,-48,-1),cream],[onLane(1,17.2,45,1),'#ca7547'],[onQuay(-1,-28,1),oil],[onQuay(1,29,-1),reed],[onLane(-1,46.85,-42,1),steel],[onLane(1,-15.65,23.7,-1),cream]] as const)truck(s,pos.x,pos.z,pos.yaw,c,true)
  for(const k of [-1,1] as const){
    const jun=strips.map(v=>streetJunction(k,v)[1])
    for(let z=-57;z<62;z+=7.25){
      if(Math.abs(z-bridgeZ)<5||jun.some(j=>Math.abs(j-z)<4.33))continue
      const x=k===-1?pass(z)-2.41:loop(z)+2.41
      lamp(s,x,z,-k)
    }
  }
}
export function crossing(s:Solid,t:Table,animated=false){
  bridge(s,animated)
  if(!animated){boat(s,-17,'#386d6a');boat(s,31,'#bb683f')}
  lines(s,t,animated)
}
