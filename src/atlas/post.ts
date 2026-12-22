import type {Anchor} from './engine.ts'
type Box={x:number,y:number,hw:number,hh:number}
const clamp=(n:number,min:number,max:number)=>Math.min(max,Math.max(min,n))
function area(a:Box,b:Box,pad=0){
  return Math.max(0,a.hw+b.hw+pad-Math.abs(a.x-b.x))*Math.max(0,a.hh+b.hh+pad-Math.abs(a.y-b.y))
}
/** Place each plate in the projected free space beside its roof. Check both
 * the immediately adjacent blocks and the control strip in screen pixels. */
export function positions(points:Anchor[],active:string|undefined,tags:(id:string)=>number){
  const W=points[0]?.w??960,H=points[0]?.h??550,u=W*.01,v=H*.01
  const font=clamp(window.innerWidth*.0099,15,19)
  const hh=(font*1.43+14)*.5
  const obstacles=points.map(p=>{
    const x=p.x*u,y=p.y*v
    const xs=p.pad?.map(([x])=>x*u)??[x-W*.082,x+W*.082]
    const r=Math.max(...xs)-Math.min(...xs)
    return {x,y:(p.foot+p.tip)*v*.5,hw:r*.408,hh:(p.foot-p.tip)*v*.44}
  })
  const placed:Box[]=[{x:W-30,y:H*.5,hw:28,hh:119}]
  const items=new Map<string,{left:number,top:number,stem:string}>()
  for(const point of [...points].sort((a,b)=>Number(b.id===active)-Number(a.id===active)||a.y-b.y)){
    const x=point.x*u,y=point.y*v
    const hw=clamp((tags(point.id)*font+34)/2,59,W*.16)
    const preferBottom=point.y>66
    let best=Infinity,box:Box|undefined
    for(const bottom of [preferBottom,!preferBottom])for(const dx of [0,-.44,.44,-.81,.81,-1.2,1.2]){
      const py=bottom?point.foot*v+hh+6:point.tip*v-hh-6
      for(const shift of [0,-.65,.65,-1,1]){
        const b={x:clamp(x+dx*hw,hw+10,W-hw-10),y:clamp(py+hh*shift,hh+11,H-hh-11),hw,hh}
        const cover=obstacles.reduce((sum,p)=>sum+area(b,p),0)
        const penalty=placed.reduce((sum,p)=>sum+area(b,p,6),0)
        const inward=x>W*.63&&y>.39*H&&y<.62*H&&dx<0?1.12*hw*3:0
        const cost=inward+Math.abs(dx)*72+Math.abs(b.y-py)*.94+Math.abs(b.x-x)*.53+(bottom===preferBottom?0:95)+.63*cover+20*penalty
        if(cost<best){best=cost;box=b}
      }
    }
    if(!box)continue
    placed.push(box)
    const a=box.x,b=box.y
    const q=Math.min(1,Math.max(0,Math.min((hw-3)/Math.max(.01,Math.abs(x-a)),(hh-3)/Math.max(.01,Math.abs(y-b)))))
    const dx=(x-a),dy=(y-b)
    const end=Math.min(1,q+Math.min(.56,(Math.hypot(dx,dy)>70?22:12)/Math.max(1,Math.hypot(dx,dy))))
    items.set(point.id,{left:a/W*100,top:b/H*100,stem:`M${a+dx*q} ${b+dy*q}L${a+dx*end} ${b+dy*end}`})
  }
  return items
}
