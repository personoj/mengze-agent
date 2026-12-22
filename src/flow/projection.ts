import {areaLabel,city,home,pointName,type Area,type Direction,type Family,type Link,type XY} from '../../shared/flows.ts'

/** Screen-space units are degrees on the spherical Mercator, north up.
 * We use an orthographic camera over a tilted map, with no rotation. */
export type Camera={x:number,y:number,span:number}
export type Frame={w:number,h:number,ox:number,oy:number,dpr:number}
export type Cartography={name:string,shapes:XY[][]}
export type Aim={kind:Family,scope:Area,dir:Direction,rows:Link[],pick:Link|undefined}
export type Lane={
  row:Link,sx:number,sy:number,tx:number,ty:number,flex:number,loft:number,
  strength:number,phase:number,leg:number,span:number
}
export type Pin={label:string,xy:XY,role:'port'|'head'|'town'|'peer',id:string,value?:string,place?:string}
export type Label=Pin&{x:number,y:number,left:number,top:number,width:number,height:number}
export const clamp=(v:number,a=0,b=1)=>v<a?a:v>b?b:v
const rad=Math.PI/180
export function merc([x,lat]:XY):XY{return [x, Math.asinh(Math.tan(lat*rad))/rad]}
export function latitude(y:number){return Math.atan(Math.sinh(y*rad))/rad}
const factor=.83
export function scale(f:Frame,c:Camera){return f.w/c.span}
export function project(p:XY,f:Frame,c:Camera):XY{
 const k=scale(f,c)
 return [f.ox+(p[0]-c.x)*k,f.oy-(p[1]-c.y)*k*factor]
}
export function move(c:Camera,f:Frame,x:number,y:number):Camera{
 const k=scale(f,c)
 return {...c,x:clamp(c.x-x/k,75,137),y:clamp(c.y+y/k/factor,14,62)}
}
export function atZoom(c:Camera,f:Frame,z:number,x=f.ox,y=f.oy){
 const target={...c,span:clamp(c.span*z,.68,84)}
 return move(target,f,(x-f.ox)*(1-c.span/target.span),(y-f.oy)*(1-c.span/target.span))
}
export function overview(a:Aim,f:Frame):Camera{
 const high=clamp((f.w/f.h)/1.7,1,1.52)
 if(a.scope==='network')return {x:111.9,y:merc([0,30.85])[1],span:43*high}
 const [x,y]=merc(home[a.scope])
 if(a.scope==='yunmeng'){
   if(a.kind==='tech')return {x:x+.16,y:y-.07,span:(a.dir==='in'?1.36:2.14)*high}
   return {x:x+(a.dir==='in'?.6:2.85),y:y+.82,span:(a.dir==='in'?21.4:11.7)*high}
 }
 if(a.kind==='people')return {x:x+.02,y:y+.10,span:6.88*high}
 if(a.kind==='tech')return {x:x+.15,y:y+.6,span:18*high}
 return {x:x-.05,y:y+.28,span:31.65*high}
}
export function framePair(r:Link,f:Frame):Camera{
 const [sx,sy]=merc(r.start),[tx,ty]=merc(r.end)
 const width=Math.abs(sx-tx),height=Math.abs(sy-ty)
 const extent=Math.max(1.32,width*1.70,height*factor*(f.w/f.h*2.49),Math.hypot(width,height)*1.51)
 return {x:(sx+tx)*.5,y:(sy+ty)*.5+extent*.002,span:clamp(extent,.85,80)}
}
export function routePosition(l:Lane,t:number):XY{
 const w=4*t*(1-t)
 return [l.sx+(l.tx-l.sx)*t+l.flex*w,l.sy+(l.ty-l.sy)*t-l.loft*w]
}
export function bend(l:Lane,t:number){
 const k=4-8*t
 return Math.atan2(l.ty-l.sy-k*l.loft,l.tx-l.sx+k*l.flex)
}
export function lanesFor(a:Aim,f:Frame,c:Camera,picked?:string){
 const lanes:Lane[]=[]
 const global=a.scope==='network'
 const visibleRows=a.rows.length
 for(const [i,r] of a.rows.entries()){
   if(r.value<=0||i>=visibleRows&&r.id!==picked)continue
   const [sx,sy]=project(merc(r.start),f,c)
   const [tx,ty]=project(merc(r.end),f,c)
   const dx=tx-sx,dy=ty-sy
   const leg=Math.hypot(dx,dy)
   if(leg<1.2)continue
   const n=Number(r.id.slice(1)),phase=(n*.6180339887499+.237)%1
   const side=dx>0?1:-1
   const high=leg*(.21+.14*phase)*(global?.68:1)
   const loft=Math.min(Math.max(9,high),f.h*.55)*(Math.abs(dx)/leg*.79+.23)
   // Lateral bow separates nearly vertical itineraries and opposing pairs.
   const flex=(global?1:side)*dy/leg*Math.min(high,f.w*.24)*(.52+.48*Math.abs(dy)/leg)+(global?0:(phase-.5)*Math.min(22,leg*.052))
   if(Math.max(sx,tx)<-Math.abs(flex)-50||Math.min(sx,tx)>f.w+Math.abs(flex)+55||Math.max(sy,ty)<-30||Math.min(sy,ty)>f.h+loft+35)continue
   const strength=Math.pow(clamp(r.weight),.85)
   const span=leg+(Math.abs(flex)+loft)*.5
   lanes.push({row:r,sx,sy,tx,ty,leg,phase,loft:loft+(global&&side<0?-.11*leg:0),flex,strength,span})
 }
 return lanes.sort((l,r)=>l.strength-r.strength)
}
export function pointsFor(a:Aim,picked?:Link):Pin[]{
 const pins:Pin[]=[]
 const seen=new Set<string>()
 const add=(place:string,xy:XY,role:Pin['role'],id:string,txt?:string)=>{
   const label=city(place)
   if(seen.has(label)&&role==='town')return
   seen.add(label)
   pins.push({label,xy,role,id,place:pointName(place),value:txt})
 }
 if(a.scope!=='network')add(areaLabel[a.scope],home[a.scope],'port','center')
 if(picked){
   const from= picked.dir==='in'||a.scope==='network'
   add(from?picked.from:picked.to,from?picked.start:picked.end,'head',picked.id)
   if(a.scope==='network')add(picked.to,picked.end,'port',picked.id)
 }
 const limit=a.scope==='network'?58:a.scope==='xiaogan'?60:10
 for(const r of a.rows.slice(0,limit)){
   if(!r.value)continue
   if(r.dir==='in'||r.scope==='network')add(r.from,r.start,'town',r.id)
   if(r.dir==='out'||r.scope==='network')add(r.to,r.end,'town',r.id)
 }
 return pins
}
type Box={left:number,top:number,width:number,height:number}
export function arrange(c:Camera,f:Frame,points:Pin[],avoid:Box[]):Label[]{
 const boxes=[...avoid],out:Label[]=[]
 const {w,h}=f,compact=w<1160
 const count=w>1330?16:w>985?12:9
 const anchors=points.map(pt=>project(merc(pt.xy),f,c))
 const space=compact?14:19
 for(const [i,p]of points.entries()){
   if(out.length>=count)break
   const [x,y]=anchors[i]
   const large=p.role!=='town'
   if(x<10||x>w-10||y<14||y>h-16)continue
   const size=large?(compact?20:24):(compact?16:18)
   const width=size*p.label.length+(large?25:9)
   const height=large?size+14:size+7
   const urgent=i===0||i===1
   const v=p.role==='port'?-1:(p.role==='head'?1:y>f.oy?1:-1)
   const u=p.role==='port'?-1:x>f.ox?1:-1
   const r=large?(compact?29:39):space
   const attempts=[
     [0,v,0],[u,0,0],[u,v,0],[-u,0,0],[-u,v,0],[0,-v,0],
     [u,-v,0],[-u,-v,0],[0,v,25],[u,0,30],[0,-v,30],[-u,0,30],
     [u,v,35],[-u,-v,35]
   ]
   let best:Box|undefined
   for(const [i,j,more] of attempts.slice(0,urgent?14:8)){
     const left=Math.round(x-width/2+i*(width*.5+(r+more)*(j?.42:.8)))
     const top=Math.round(y-height/2+j*(height*.5+(r+more)*(i?.52:1)))
     if(left<12||top<12||left+width>w-9||top+height>h-12)continue
     if(boxes.some(b=>b.left+b.width>left-10&&b.left<left+width+10&&b.top+b.height>top-7&&b.top<top+height+7))continue
     if(anchors.slice(0,large?2:13).some(([px,py],k)=>k!==i&&px>left-7&&px<left+width+7&&py>top-5&&py<top+height+5))continue
     best={left,top,width,height}
     break
   }
   if(best){boxes.push(best);out.push({...p,...best,x,y})}
 }
 return out
}
