/** The image is generated in a 400-unit frame, recomputed only on resize.
 *  No town, building or light here is an assertion about the real site. */
export type Ctx=CanvasRenderingContext2D
export function seed(n:number){
  return function(){
    n=(Math.imul(1664525,n)+1013904223)>>>0
    return n/4294967296
  }
}
export function layer(w:number,h:number){
  const canvas=document.createElement('canvas');canvas.width=Math.round(w);canvas.height=Math.round(h)
  return canvas.getContext('2d')!
}
export const tau=Math.PI*2
export const ink=(c:Ctx,color:string,x:number,y:number,w:number,h:number)=>{
  c.fillStyle=color;c.fillRect(x,y,w,h)
}
export function spot(c:Ctx,x:number,y:number,rx:number,ry:number,col:string,alpha=1){
  c.save();c.translate(x,y);c.scale(rx,ry);c.globalAlpha*=alpha
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore()
}
export function line(c:Ctx,points:number[],color:string,w=.55,close=false){
  c.beginPath();c.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  if(close){c.closePath();c.fillStyle=color;c.fill()}
  else{c.strokeStyle=color;c.lineWidth=w;c.stroke()}
}
function circle(c:Ctx,x:number,y:number,r:number,col:string|CanvasGradient){
  c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill()
}
function slopedFactory(c:Ctx,x:number,y:number,w:number,h:number,scale:number,r:()=>number){
  c.save()
  c.translate(x,y);c.scale(scale,scale)
  // Industrial sawtooth roofs, end walls, roof braces and lamplit windows.
  const tone=r()<.35?'#366562':'#37625d'
  ink(c,tone,0,-h,w,h)
  const n=Math.max(1,Math.floor(w/10)),u=w/n
  for(let k=0;k<n;k++){
    const x=k*u
    line(c,[x,-h,x+u*.78,-h-3,x+u,-h],'#2e5556',.5,true)
    line(c,[x-.3,-h,x+u*.78,-h-3,x+u,-h],'#c6c591',.52)
    line(c,[x+u*.89,-h-1.1,x+u*.97,-h],'#ffd28a',.5)
    for(let j=0;j<3;j++){
      const col=r()<.65?'#ffda8e':'#7f9b7c'
      ink(c,col,x+u*.08+j*2.7,-h+1,2,1.3)
      if(col==='#ffda8e')spot(c,x+u*.08+j*2.7+1,-h+1.5,3.8,2.5,'#ffca6a',.26)
    }
    if(k%2===0)ink(c,'#253f42',x+1,-h+3.7,u-2,h-3.7)
    ink(c,'#284747',x,-h,.55,h)
  }
  const cx=w-4,cy=-h-8-r()*5
  ink(c,'#345854',cx,cy,1.8,-cy-h)
  ink(c,'#e9bb73',cx,cy,.6,-cy-h)
  ink(c,'#294d4d',cx-.4,cy,2.5,.7)
  c.restore()
}
function trees(c:Ctx,x:number,x2:number,y:number,h:number,color:string,r:()=>number){
  for(let i=x;i<x2;i+=.7+r()*3.2){
    const size=h*(.35+r()*.65),w=size*(.4+.35*r())
    const cy=y-(.24+r()*.5)*size
    ink(c,color,i-.65,cy,1.3,y-cy+.5)
    for(let j=0;j<9;j++){
      const t=r()*tau,rad=.48*r()
      const xx=i+Math.sin(t)*w*rad,yy=cy+Math.cos(t)*size*rad
      circle(c,xx,yy,(.14+r()*.23)*w,color)
      if(j===8)circle(c,xx-.5,yy-1,.25+r()*.7,'#a6bc8744')
    }
  }
}
function bridge(c:Ctx,r:()=>number){
  c.save();c.translate(265,0)
  const top=(i:number)=>-12-Math.sin((i+.5)*.012)*8
  for(let i=2;i<=142;i+=25){
    const yy=top(i)
    line(c,[i-4,yy+2,i-1.1,yy+5,i-.9,0,i+.9,0,i+1.1,yy+5,i+4,yy+2],'#264c4c',.5,true)
    ink(c,'#6b8471',i-.9,yy+4,.55,-yy-4)
    ink(c,'#224344',i-2.3,-1.6,4.6,1.6)
    for(let j=0;j<10;j++)ink(c,'#afbe9544',i-3+r()*4,r()*7,.5+r()*4,.42)
  }
  for(let i=0;i<=140;i+=.9){
    const yy=top(i)
    ink(c,'#264746',i,yy,1.3,2.5);ink(c,'#b1b58b',i,yy,1.3,.45)
    if(i%4<.9)ink(c,'#234d49',i,yy-1.5,.45,1.7)
    ink(c,'#224944',i,yy-1.6,1.1,.33)
    if(i%13<.9){
      line(c,[i,yy,i,yy-5,i-1.6,yy-6.1,i-2.75,yy-6.1],'#274b4a',.52)
      spot(c,i-2.7,yy-5.9,3.9,3.9,'#ffd164',.68)
      circle(c,i-2.75,yy-5.9,.88,'#fff4b7')
    }
  }
  ink(c,'#34595a',0,-10,4,10)
  c.restore()
}
function reed(c:Ctx,x:number,y:number,ht:number,w:number,d:number,r:()=>number,col:string){
  const lx=x+d,ly=y-ht*.78
  c.beginPath();c.moveTo(x,y)
  c.quadraticCurveTo(x+d*.21,y-ht*.45,lx,ly)
  c.strokeStyle=col;c.lineWidth=w;c.stroke()
  c.save();c.translate(lx,ly);c.rotate(d*.013)
  for(let i=0;i<58;i++){
    const t=r(),dx=(r()-.5)*7.5*(1-t*.73)
    line(c,[0,-ht*.23*t,dx*1.2,-ht*.23*t+(-.5+r())*3.5],i%3===2?'#d4bd7d75':col,.35+r()*.75)
  }
  c.restore()
  const bx=x+d*.2,by=y-ht*.28
  for(let j=0;j<5;j++){
    const dx=(r()-.44)*52,dy=-ht*.34*r()
    c.beginPath();c.moveTo(bx,by)
    c.quadraticCurveTo(bx+dx*.5,by+dy*1.4,bx+dx,by+dy)
    c.quadraticCurveTo(bx+dx*.5,by+dy*1.08,bx,by+6)
    c.fillStyle=col;c.fill()
  }
}
export function paintBank(c:Ctx,front:Ctx,H:number,hy:number,sx:number,sy:number,compact:boolean){
  const r=seed(40916)
  const g=c.createLinearGradient(0,0,0,H)
  const u=hy/H
  for(const [q,color] of [
    [0,'#092c32'],[u*.39,'#18494c'],[u*.62,'#286061'],[u*.8,'#539087'],
    [u*.91,'#c0b98c'],[u,'#f9ce89'],[u+.0001,'#88aaa0'],
    [Math.min(1,u+(compact?.16:.063)),'#23645f'],[Math.min(1,u+(compact?.34:.17)),'#164c4c'],[1,'#092e32'],
  ] as const)g.addColorStop(q,color)
  c.fillStyle=g;c.fillRect(0,0,400,H)
  c.save();c.translate(0,hy)
  const dy=sy-hy
  // High sky, fine paper flecks, falling swathes of cloud.
  for(let j=0;j<125;j++){
    const x=r()*400,y=-hy*r()
    if(y>dy-20)continue
    const v=r()
    circle(c,x,y,.18+r()*.6,'#c6e0d798')
    if(v>.93)spot(c,x,y,2.3,2.3,'#b6eee3',.36)
  }
  spot(c,sx,dy+14,198,compact?64:116,'#f2c581',.78)
  spot(c,sx,dy+8,125,64,'#ffc274',.69)
  spot(c,sx,dy,63,53,'#ffd579',.82)
  const sun=c.createLinearGradient(0,dy-20,0,dy+20)
  sun.addColorStop(0,'#fffade');sun.addColorStop(.65,'#fff2b5');sun.addColorStop(1,'#ffbd75')
  circle(c,sx,dy,compact?13.8:20.5,sun)
  for(let i=0;i<39;i++){
    const x=r()*458-29,y=-21-r()*125
    const width=14+r()*120
    for(let j=0;j<19;j++){
      const span=r()*.6+.2,px=x+width*(r()-.5),py=y+(r()-.5)*5+Math.sin(px/57)*2
      ink(c,j%3?'#ffecaa11':'#ffc88311',px,py,span*width*r(),.2+r()*.85)
    }
  }
  for(let i=0;i<6;i++)spot(c,r()*400,-8-r()*52,112,10,'#ffcd96',.22)
  // Layered ridgelines with different spatial frequencies and valley widths.
  const mountain=['#a3ab85','#78978a','#4f7e76','#32645e','#235352']
  for(const [k,color] of mountain.entries()){
    const path:number[]=[]
    let prev=0
    for(let x=-3;x<=403;x+=.5){
      const u=1+Math.abs((x-sx)/220),h=Math.pow(u,2.4)-1
      const noise=Math.sin(x*.013+k*2.97)*10+Math.sin(.052*x+k*2)*4.1+Math.sin(x*.111+k*5)*2.1+Math.sin(x*.28)*.93
      prev=.91*prev+(r()-.5)*1.11
      const valley=Math.min(1,Math.abs((x-sx)/148))
      const y=-Math.max(1,(34-7*k)+(h*(6-k*.62))+(noise+prev)*(.4+valley*.58))*(compact?.64:1)
      path.push(x,y)
    }
    path.push(403,0,-3,0)
    line(c,path,color,.5,true)
    for(let j=0;j<9;j++)spot(c,r()*400,-(5-k)*4-r()*11,38+r()*128,4+r()*7,'#efcc97',.24)
  }
  spot(c,sx,-7,100,47,'#ffd08a',.76)
  for(let j=0;j<92;j++){
    const x=r()*400,y=-3-r()*10
    ink(c,'#ffe89d',x,y,.7+r()*1.1,.6+r()*.45)
    spot(c,x,y,2.9,1.7,'#ffc366',.34)
  }
  trees(c,0,127,-4,12,'#204c4b',r);trees(c,290,404,-1,9,'#225552',r)
  slopedFactory(c,-3,-2,55,11,1.3,r)
  slopedFactory(c,47,-2,45,7,1.06,r)
  slopedFactory(c,102,-4,36,9,.74,r)
  slopedFactory(c,301,-8,46,9,.87,r)
  slopedFactory(c,334,-9,56,13,1.16,r)
  bridge(c,r)
  trees(c,-9,29,-1,15,'#123b3c',r);trees(c,58,77,-.5,6,'#17413f',r)
  trees(c,381,412,-.5,22,'#123b3c',r)
  for(let i=0;i<3;i++){
    const y=-i*.85
    line(c,[0,y,104-i*5,y,148,0],i===0?'#173c3e':'#224847',1)
    line(c,[236,y+1,400,y+1],'#274b48',1.1)
  }
  // Ripples catch a broken mirror of the opposite bank, never the text.
  const density=c.canvas.width/400
  for(let y=1;y<74;y+=.66){
    c.globalAlpha=.52*Math.pow(1-y/75,2)
    c.drawImage(c.canvas,0,(hy-y*.86)*density,400*density,density,
      (r()-.5)*(1+y*.33),y,400,.83)
  }
  c.globalAlpha=1
  for(let j=0;j<1080;j++){
    const x=r()*400,y=180*r()**1.9
    const brightness=r()
    const len=(.8+r()*10)*(.6+y/55)
    c.globalAlpha=1-Math.min(1,y/170)
    line(c,[x,y,x+len*.45,y-r()*.4,x+len,y],brightness<.57?'#a1d1b738':'#0f484b33',.36+r()*.64)
  }
  c.globalAlpha=1
  spot(c,sx,3,61,69,'#ffc775',.58)
  spot(c,sx,17,85,91,'#ffe89b',.3)
  for(const x of [17,42,85,123,246,259,287,314,337,346,359,382]){
    for(let j=0;j<16;j++){
      const y=r()**2*26
      ink(c,'#ffc67066',x+(r()-.5)*(2+y*.38),y,1.1+r()*3,.35+r()*.46)
    }
  }
  c.restore()
  // The foreground is separate so that grasses overlap all illuminated waves.
  front.save();front.translate(0,hy)
  for(const direction of [1,-1]){
    front.save();if(direction<0){front.translate(400,0);front.scale(-1,1)}
    const off=compact?58:137
    for(let i=0;i<31;i++){
      const x=r()*79-20
      reed(front,x,off+x*.48,30+r()*78,1,(r()-.33)*38,r,i<13?'#1b504d':'#0d383a')
    }
    for(let i=0;i<27;i++)reed(front,r()*96-22,off+54,32+r()*57,1,(r()-.27)*51,r,'#0b3335')
    spot(front,0,off+53,126,111,'#0b3235',.95)
    front.restore()
  }
  front.restore()
  const fog=front.createLinearGradient(0,hy+(compact?0:49),0,H)
  fog.addColorStop(0,'#082e3100');fog.addColorStop(.46,'#0b36389e');fog.addColorStop(1,'#082d32b6')
  front.fillStyle=fog;front.fillRect(0,0,400,H)
  if(compact){
    const f=front.createLinearGradient(0,0,400,0)
    f.addColorStop(0,'#0c3638d6');f.addColorStop(.6,'#0c343733');f.addColorStop(1,'#103a3c00')
    front.fillStyle=f;front.fillRect(0,0,400,H)
  }
}
