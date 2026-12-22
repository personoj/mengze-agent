/**
 * Panoramic section for the county investigation. A symbolic landscape,
 * not a geospatial layer. Fixed vanishing direction across all buildings.
 * The drawing is rasterised once per county, vehicles are separate SVGs.
 */
import {tau,seed,line,spot} from './bank.ts'
import type {Archetype} from '../../shared/study.ts'
type Paint=string|CanvasGradient
const tones={
  '共生型':['#e8f5ed','#fff5d1','#99d1bc','#448d7c','#faad4b'],
  '依附型':['#d7eae7','#fff4d7','#a3cdc1','#4a8c7f','#f0ac57'],
  '过流型':['#cfdfeb','#fff0d7','#a5c6c9','#55868a','#ffab64'],
  '衰退型':['#e5e6dd','#fbe9c8','#b5c4b4','#778a78','#e39258'],
  '待定':['#ebeeea','#f7f4e7','#c6d3cc','#859b93','#dfb581'],
} satisfies Record<Archetype,string[]>
const day=['#89b361','#559663','#3f8056','#226550','#184c48']
const gold=['#f4cb61','#d2a542','#ad8a35','#788244','#536b42']
const pine=['#6ba374','#448967','#246a5c','#1c5b54','#174846']

export function countySeed(key:string){
  let n=257
  for(const x of key)n=(n*31+x.charCodeAt(0))>>>0
  return n
}
export function drawCounty(canvas:HTMLCanvasElement,key:string,kind:Archetype){
  const w=1000,h=238,px=Math.min(3,Math.max(2.2,window.devicePixelRatio))
  canvas.width=Math.round(w*px);canvas.height=Math.round(h*px)
  const c=canvas.getContext('2d',{alpha:false})!
  c.scale(px,px)
  const r=seed(countySeed(key)),[sky,warm,water,deep,sun]=tones[kind]
  const speck=seed(countySeed(key)^21319)
  const calm=kind==='衰退型'||kind==='待定',building=kind==='过流型',busy=kind==='共生型'
  const mix=(a:number,b:number)=>a+(b-a)*r()
  function gradient(x:number,y:number,X:number,Y:number,...colors:string[]){
    const g=c.createLinearGradient(x,y,X,Y)
    colors.forEach((z,i)=>g.addColorStop(i/(colors.length-1),z));return g
  }
  function rect(x:number,y:number,w:number,h:number,f:Paint){
    c.fillStyle=f;c.fillRect(x,y,w,h)
  }
  function poly(pts:number[],fill:Paint,edge?:string,t=.5){
    c.beginPath();c.moveTo(pts[0],pts[1])
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
    c.closePath();c.fillStyle=fill;c.fill()
    if(edge){c.strokeStyle=edge;c.lineWidth=t;c.stroke()}
  }
  function oval(x:number,y:number,rx:number,ry:number,fill:Paint){
    c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fill()
  }
  const stroke=(color:string,t:number,...v:number[])=>line(c,v,color,t)
  function local(x:number,y:number,scale:number,fn:()=>void){
    c.save();c.translate(x,y);c.scale(scale,scale);fn();c.restore()
  }
  function tree(x:number,y:number,size:number,palette=day){
    const tall=mix(.8,1.12),height=size*tall
    oval(x+size*.17,y,size*.78,size*.085,'#234c3740')
    poly([x-size*.045,y,x+size*.035,y,x+size*.015,y-height*.74,x-size*.02,y-height*.74],'#405944')
    const breadth=.23+.23*r()
    const qx=x+size*.048,qy=y-height*.61
    oval(qx,qy,size*breadth,height*.36,palette[3])
    for(let j=0;j<18;j++){
      const phi=j*2.4,u=.28+.74*r()
      const xx=Math.cos(phi)*u,yy=Math.sin(phi)*u
      const t=Math.min(4,Math.max(0,Math.round(2+xx+yy*1.44+r()*.7-.56)))
      const rad=mix(.11,.23)
      oval(qx+xx*size*breadth*.85,qy+yy*height*.32,size*rad,height*rad,palette[t])
      if(j%3===0)oval(qx+xx*size*breadth*.85-.06*size,qy+yy*height*.32-.07*size,size*.06,height*.045,'#fffcb43b')
    }
    if(size>14)stroke('#514e31aa',size*.023,x,y-height*.17,x+size*.07,y-height*.38,x-size*.09,y-height*.54)
    if(size>10){
      const flecks=Math.min(68,Math.floor(size*1.6))
      for(let j=0;j<flecks;j++){
        const a=speck()*tau,u=Math.sqrt(speck())
        const xx=Math.cos(a)*u,yy=Math.sin(a)*u
        const color=xx+yy<-.58?(speck()>.42?'#f5ee9e72':'#eef7b649'):(speck()>.27?'#0e473a34':'#ffefaf54')
        const w=size*(.009+speck()*.031)
        oval(qx+xx*size*breadth*.95,qy+yy*height*.41,w*1.32,w,color)
      }
    }
  }
  function grove(x:number,X:number,y:number,size:number,distant=false){
    for(let i=x;i<X;i+=size*mix(.33,.75)){
      const z=mix(.43,1.13)*size
      tree(i,y+mix(-1,1),z,r()<(distant?.04:calm?.37:.13)?gold:r()>.56?pine:day)
    }
  }
  function chimney(x:number,y:number,h:number,d:number,pale=false){
    rect(x,y-h,d,h,gradient(x,0,x+d,0,'#d2c4a6','#fff5d6',pale?'#a6b7ad':'#b17d59','#5a7772'))
    for(let i=0;i<2;i++)rect(x-.05,y-h+2+d*1.67*i,d+.1,d*.76,pale?'#aec4bb':'#bd5a32')
    oval(x+d*.5,y-h,d*.53,d*.17,'#668480')
    for(let k=1;k<5;k++)rect(x-.25,y-h+h*k*.2,d+.5,.42,'#445f58bb')
  }
  function tower(x:number,y:number,w:number,h:number,pristine=false){
    const top=y-h,span=w*.37,up=w*.117
    const bl=pristine?'#266f70':'#456f6d',f=pristine?'#61aca8':'#87aaa1'
    poly([x,top,x+span,top-up,x+span+w,top-up,x+w,top],'#f9f4df','#e1dfbd')
    poly([x+w,y,x+w+span,y-up,x+w+span,top-up,x+w,top],gradient(x+w,top,x+w+span,y,'#88aeaa','#4d7570'))
    rect(x,top,w,h,gradient(x,top,x,y,pristine?'#fffef0':'#fff6d8','#b3c9b9'))
    const floors=Math.max(2,Math.floor(h/7))
    const space=(h-3)/floors
    for(let i=0;i<floors;i++){
      const by=top+2.3+i*space,wt=space*.62
      rect(x+1.4,by,w-2.8,wt,gradient(0,by,0,by+wt,bl,f))
      for(let j=x+3;j<x+w-2;j+=3.5){
        rect(j,by,.57,wt,'#d9dfc7')
        if(r()<.08)rect(j+.5,by,2.56,wt,'#efd290ba')
      }
      poly([x+w+1,by,x+w+span-.8,by-up+.6,x+w+span-.8,by-up+wt,x+w+1,by+wt],i%2?'#2c5d5e':'#366b65')
    }
    for(let i=0;i<4;i++)rect(x+w*i/4,top,1.24,h,'#e9efdf')
    rect(x,top-.45,w,1.35,'#fff7da')
    rect(x+w*.34,top-up-2.6,w*.46,2.5,'#dddac6')
    rect(x+w*.34,top-up-3,w*.46,.55,'#f6f6e1')
    if(h>45)stroke('#486565',.6,x+w*.65,top-up-2.4,x+w*.65,top-up-9.4)
    rect(x-2,y-4.6,w*.27,4.6,bl)
    rect(x-3,y-5.1,w*.29+1.4,.97,'#fff4de')
  }
  function workshop(x:number,y:number,w:number,h:number,tone='green',ridge=false){
    const side=w*.27,rise=side*.31,from=y-h,blue=tone==='blue',red=tone==='rust'
    const b=red?'#865f40':blue?'#32606a':'#236857',m=red?'#c5854b':blue?'#427f8c':'#388772',cap=red?'#f6bc78':blue?'#74a4ae':'#67a99a'
    poly([x+w,from,x+w+side,from-rise,x+w+side,y-rise,x+w,y],gradient(x+w,from,x+w+side,y,'#456561','#89a89a','#b2c3ad'))
    rect(x,from,w,h,gradient(0,from,0,y,'#e8e3c4','#fff7df','#d9dfc9'))
    const unit=w/Math.max(3,Math.floor(w/10))
    for(let k=0;k<w/unit-.25;k++){
      const l=x+unit*k
      rect(l+.6,from+3,unit-1.12,h*.245,gradient(0,from+2,0,from+h*.4,'#2c615f','#82aaa0'))
      rect(l+unit*.45,from+3,.66,h*.245,'#edefd7')
      rect(l+.6,from+3+h*.12,unit-1.12,.46,'#d8e8cf')
      if(k%4===0){
        rect(l+1.2,y-h*.52,unit-2.6,h*.52,'#345655')
        rect(l+2,y-h*.46,unit-4.3,h*.46,'#789b8e')
        for(let j=0;j<5;j++)rect(l+2,y-h*.46+j*h*.079,unit-4.3,.48,'#345957')
      }else rect(l+.6,y-h*.37,unit-.9,h*.18,'#678f87')
      rect(l,from,.64,h,'#b6cbbe')
    }
    for(let j=2;j<side-1;j+=3.4)rect(x+w+j,from+2.6-j*.31,2.4,h*.4,'#345d58')
    const ht=from-.8
    if(ridge){
      const unit=w/3,peak=Math.min(6.6,w*.079)
      for(let j=2;j>=0;j--){
        const p=x+j*unit
        const tip=p+unit*.74
        poly([tip,ht-peak,p+unit,ht,p+unit+side,ht-rise,tip+side,ht-peak-rise],b)
        poly([p,ht,tip,ht-peak,tip+side,ht-peak-rise,p+side,ht-rise],gradient(0,ht-peak-rise,0,ht,cap,m,b))
        poly([p,ht,tip,ht-peak,p+unit,ht],gradient(0,ht-peak,0,ht,'#e4d7b3','#fff8d5'))
        poly([p+.22*unit,ht-.46,tip,ht-peak+.94,p+.91*unit,ht-.46],b)
        for(let n=1;n<6;n++)stroke('#cef3e13f',.59,p+n*unit*.12,ht-n*peak*.166,p+n*unit*.12+side,ht-n*peak*.166-rise)
        stroke('#f6f9da',.95,p-.3,ht,tip,ht-peak,tip+side,ht-peak-rise)
        stroke('#4b6152',.85,tip,ht-peak,p+unit,ht)
      }
    }else{
      poly([x-.8,ht,x+side,ht-rise-.4,x+w+side+.7,ht-rise-.4,x+w+.6,ht],gradient(x,ht-rise,x,ht,b,m,cap))
      for(let p=3;p<w-1;p+=2.35)stroke('#d8f3d440',.58,x+p,ht,x+p+side,ht-rise)
      for(let j=1;j<4;j++)rect(x+w*j*.2+side*.6,ht-rise*.6-1,w*.13,1.3,'#e3f0d3')
      stroke('#efedd2',.73,x-.8,ht,x+w+.6,ht,x+w+side+.7,ht-rise-.4)
    }
    rect(x-.7,ht+.5,w+1.3,1.36,b)
    rect(x,ht+1.86,w,3.3,gradient(0,ht+1.8,0,ht+5,'#3b433770','#273e3500'))
    rect(x,ht+h*.56,w,.81,'#b9ac88')
    rect(x,ht+h*.56+.83,w,1.4,'#fff5d3')
    if(h>18){
      for(let n=1;n<4;n++){
        const x0=x+w*.198*n
        rect(x0,y-h*.44,3.8,2.74,'#798f7a')
        rect(x0-.38,y-h*.44-.31,3.64,2.42,'#edeccb')
        oval(x0+1.28,y-h*.44+.98,1,.89,'#87998e')
      }
      for(let j=1;j<=2;j++){
        const x0=x+w+side*j*.37,y0=y-rise*j*.37
        stroke('#335f5c',.9,x0,y0,x0,y0-h+2)
        stroke('#ddedbf',.41,x0-.53,y0,x0-.53,y0-h+2)
      }
    }
    rect(x,y-1,w,.86,'#5b8073')
    rect(x+unit,y-h*.55,unit*1.6,1.5,red?'#f7c87c':'#3b8476')
  }
  function silo(x:number,y:number,tall:number,width:number){
    const cy=y-tall,half=width*.5
    rect(x,cy,width,tall,gradient(x,cy,x+width,cy,'#beb99e','#f3e9cb','#fff9dc','#c2ccc0','#73908c'))
    poly([x,cy,x+half,cy-width*.35,x+width,cy],'#4e8b80')
    poly([x+half,cy-width*.35,x+width,cy,x+half,cy],'#326660')
    oval(x+half,cy,width*.5,width*.09,'#779b80')
    for(let i=1;i<9;i++){
      const y=cy+tall*i*.105
      rect(x,y,width,.38,'#5c756677')
      rect(x,y+.54,width,.35,'#fffbd7')
    }
    rect(x+2,cy,1.18,tall,'#54756b')
    rect(x,cy+3,width,1.1,'#427970')
    rect(x,y-4,width,4,'#66887c')
  }
  function crane(x:number,y:number,h:number,flip=false){
    local(x,y,1,()=>{
      if(flip)c.scale(-1,1)
      const col='#bb762d',hi='#f3b346'
      stroke(col,1.7,-3,0,-2.2,-h,2.2,-h,3,0)
      for(let i=4;i<h;i+=6)stroke(hi,.96,-2.8,-i,2.8,-i-3,-2.8,-i-6)
      stroke(col,.8,-23,-h+.5,-.5,-h-10,42,-h)
      stroke(col,.85,-17,-h,-10,-h-2,-1,-h-11,0,-h)
      stroke(col,1.25,-26,-h+3,54,-h+3,43,-h,-26,-h,-26,-h+3)
      for(let k=-24;k<43;k+=5.5)stroke(hi,.8,k,-h+2.8,k+2.4,-h,k+5.5,-h+2.8)
      rect(-24,-h+3,8,4,'#6e8674')
      rect(2,-h+3,5,4,'#f7b14b');rect(3.5,-h+3.2,3.3,2.9,'#3b6563')
      stroke('#66766d',.55,33,-h+3,33,-h+26,35,-h+26,35,-h+3)
      rect(32.3,-h+25.4,3.4,2.3,col)
      rect(-3, -h+3,6,1.5,hi)
    })
  }
  function gantry(x:number,y:number,span:number,high:number){
    const top=y-high
    for(const dx of [0,span]){
      stroke('#715e43',1.35,x+dx-1.8,y,x+dx,top,x+dx+1.8,y)
      stroke('#eda339',.85,x+dx-1.8,y,x+dx,top)
      for(let n=1;n<7;n++)stroke('#926934',.59,x+dx-n*.23,top+n*high/7,x+dx+n*.23,top+(n+.4)*high/7)
    }
    rect(x-6,top-2.8,span+17,3,'#ac6833')
    rect(x-6,top-2.7,span+17,1.3,'#f3a447')
    rect(x+span*.51-2,top,7,4,'#d59741')
    rect(x+span*.51-1,top+.5,5,2,'#47605b')
    stroke('#52615a',.66,x+span*.51,top+4,x+span*.51,top+13,x+span*.51+1,top+13)
  }
  function dock(x:number,y:number){
    for(const n of [0,13,27,41,55,69]){
      rect(x+n,y,2.8,12,gradient(x+n,0,x+n+2.8,0,'#eee1c0','#405c56'))
      oval(x+n+2,y+12,4,.62,'#2b554f85')
    }
    rect(x-3,y-1,77,3,'#526557')
    rect(x-3,y-1.5,77,1.6,'#fff4cd')
    for(let i=0;i<8;i++){
      const a=x+i*9.6
      rect(a,y-4,1.1,4.3,'#40554a')
      rect(a,y-4.7,1.1,1,'#d3964e')
      if(i<7)stroke('#4a655c',.52,a,y-3,a+4.8,y-2.19,a+9.6,y-3)
    }
    for(let i=0;i<4;i++){
      const a=x+10+i*14.6
      oval(a,y+2,1.79,1.79,'#354b46');oval(a,y+2,.95,1,'#bdb193')
    }
  }
  function rushes(start:number,range:number,density:number){
    for(let j=0;j<density;j++){
      const x=start+speck()*range,g=x<500?-1:1
      const y=239+speck()*8
      const top=y-4-speck()*24,dx=(speck()-.56)*14
      const col=speck()>.49?'#476c44':'#254f3c'
      stroke(col,.39+speck()*.37,x,y,x+dx*.27,top+7,x+dx,top)
      poly([x,y-7,x+.8,top+10,x+dx+g*6,top+6],col)
      if(j%3===0)oval(x+dx,top,.88,2.73,speck()>.7?'#c29943':'#8b6b36')
    }
  }
  c.lineJoin='round';c.lineCap='round'
  rect(0,0,w,h,gradient(0,0,0,131,sky,warm,'#fff1c7'))
  const sx=92+r()*210
  spot(c,sx,36,200,128,'#ffe6a8',.62)
  oval(sx,38,24,24,gradient(0,14,0,63,sun+'bf','#ffe8bc'))
  for(let i=0;i<52;i++)spot(c,r()*w,r()*69,mix(35,125),mix(.5,6),'#fffbec',mix(.11,.72))
  for(let k=0;k<5;k++){
    const phi=r()*19,phi2=r()*19,amp=13-1.8*k
    let val=0,p=0
    const path=[-4,120]
    for(let x=-4;x<w+6;x+=2.2){
      val=val*.86+mix(-1,1)
      p=p*.91+mix(-.4,.4)
      const top=43+14*k+amp*(Math.sin(x*.022+phi)+.6*Math.sin(x*.045+phi2)+.35*Math.sin(x*.098+phi))+val*1.1+p*2
      path.push(x,top)
    }
    path.push(w+6,127)
    const color=['#a2ccbe','#8bbdb0','#79ac9d','#569a88','#448771'][k]
    poly(path,gradient(0,26+14*k,0,108+k*10,color+(calm?'93':'cf'),warm+'2a'))
    for(let j=0;j<8;j++)spot(c,r()*w,61+13*k,mix(48,160),mix(3,9),'#fffbe9',.5)
  }
  const distant=seed(countySeed(key)+17)
  for(let x=-4;x<=w;x+=4+distant()*7){
    const high=12+34*Math.max(0,Math.sin(x*.012))*(calm?.43:1)
    const width=4+distant()*13,tall=5+distant()*high
    rect(x,107-tall,width,tall,'#5f908478')
    rect(x,107-tall,width*.7,tall,'#f5f1ca74')
    for(let i=0;i<tall/3-1;i++)rect(x+1,108.6-tall+i*3,width*.52,.71,'#6d9d9384')
  }
  rect(0,91,w,36,gradient(0,91,0,127,'#fff4d100','#fff2c8b0'))
  rect(0,115,w,66,gradient(0,112,0,180,'#92b675','#879a5d','#6a8f64'))
  for(let i=0;i<23;i++){
    const x=r()*w,y=mix(117,144),ww=mix(35,118)
    poly([x-29,y+9,x,y,x+ww,y,x+ww-29,y+9],i%3===0?'#d4c264':i%3===1?'#dce2a5':'#a2bf80')
  }
  c.save();c.globalAlpha=.72
  grove(-10,1010,125,13,true)
  for(let j=0;j<15;j++){
    const xx=70*j+mix(-24,7),yy=117+r()*12
    workshop(xx,yy,mix(37,85),mix(7,19),j%3===0?'rust':'blue',j%3===1)
  }
  c.restore()
  rect(0,78,w,62,gradient(0,78,0,143,'#f5edcb03','#f8edca44'))
  // Western bank · legacy farms, warehouses and railhead.
  tower(-9,129,39,49)
  tower(31,136,23,42)
  for(let k=0;k<4;k++)silo(91+13.5*k,132,k===3?41:37,13)
  stroke('#316b66',1,87,89,151,89,151,122)
  workshop(-14,148,81,24,'green')
  workshop(89,146,77,19,'rust',true)
  workshop(206,136,83,19,'blue')
  grove(2,88,155,22);grove(118,154,156,15);grove(266,318,145,22)
  // A cable-stayed span conveys how skills, capital and orders enter.
  for(const bx of [193,266]){
    const top=bx===193?60:74
    for(let j=1;j<=7;j++){
      const X=bx-(bx===193?7.2:5)*j
      stroke('#fdf8dd',1.11,bx,top+j*2.2,X,138)
      stroke('#cad7c1',.78,bx,top+j*2.2,bx+(bx===193?5.7:7)*j,138)
    }
    poly([bx-4.3,161,bx-2.7,top,bx+.25,top,bx+4.5,161],'#648c84')
    poly([bx-4.3,161,bx-2.7,top,bx-1.1,top,bx+.6,161],'#f4f1d6')
    rect(bx-2.9,top-2,3.4,2.7,'#d58346')
  }
  rect(124,137.6,210,4.9,'#577673')
  rect(124,136.7,210,1.8,'#fff5d9')
  for(let j=0;j<6;j++)rect(145+33*j,142.6,2.2,16,'#79a091')
  c.save();c.globalAlpha=.72
  grove(101,274,160,10)
  c.restore()
  // Industrial park · works, rolling shutters, cabins, containers.
  chimney(346,136,53,6);chimney(361,138,65,5,true)
  workshop(318,140,78,24,'blue')
  crane(building?452:429,128,building?88:69)
  if(!calm)tower(514,132,28,53,true)
  for(let j=0;j<3;j++)silo(580+j*11.4,139,41-j*2,11)
  if(building)crane(572,128,76,true)
  rect(302,144,370,15,'#bbc4aa')
  rect(288,148,428,1.6,'#e8e0bc')
  workshop(389,151,96,33,'green',true)
  workshop(501,153,111,27,'blue')
  for(let j=0;j<12;j++){
    const x=306+16*(j%5),y=155-6.9*Math.floor(j/5)
    rect(x,y-6.3,15.6,6.3,['#aa5639','#e39c50','#3b8083','#306057'][j%4])
    rect(x,y-6.3,15.6,.81,'#ebd7ab')
    for(let k=1;k<8;k++)rect(x+k*1.83,y-5.6,.46,5.1,'#41312245')
  }
  grove(278,323,161,17);grove(371,392,160,20)
  grove(489,513,158,11);grove(600,699,160,17)
  // Eastern bank · local suppliers, skill formation, R&D.
  workshop(637,139,62,20,'rust',true)
  if(!calm){
    for(let j=0;j<3;j++)tower(736+32*j,132+4*j,27,(busy?65:51)+j*6,!calm)
  }else{
    workshop(740,132,93,19,'rust',true)
    chimney(815,119,32,4)
    grove(747,820,138,14)
  }
  if(busy)tower(863,123,29,74,true)
  tower(684,147,41,35,true)
  workshop(750,152,88,24,'green')
  workshop(850,149,79,25,calm?'rust':'blue',true)
  chimney(946,126,34,5,true);tower(956,141,35,53,true)
  workshop(924,155,68,18,'green')
  if(kind==='依附型'||building)gantry(295,151,50,38)
  grove(686,779,157,13);grove(824,860,160,19);grove(920,1018,164,25)
  // Quay and the shadow of the embankment on water.
  rect(0,167,w,h-167,gradient(0,173,0,h,deep,water,'#cfe5d5'))
  rect(0,156,w,18,'#91a695')
  rect(0,156,w,2.2,'#faf1d1')
  rect(0,159,w,2.8,'#526e63')
  rect(0,165,w,9,gradient(0,165,0,177,'#4d6d61','#7d9988','#b1c3a9'))
  for(let x=0;x<=w;x+=19){
    rect(x,166,1.3,9,'#3d5a524d')
    rect(x+1,166,1.3,9,'#e5e8bc47')
  }
  for(let x=0;x<w;x+=31){
    stroke('#456759',.9,x,155,x,145.6,x+1.4,144.4,x+4,144.4)
    stroke('#e8c176',1.1,x+2,144.8,x+4.6,144.8)
  }
  for(const [x,X,size]of [[-10,93,22],[118,156,16],[236,309,12],[380,427,17],[511,588,10],[608,708,21],[759,799,13],[873,996,18]]){
    grove(x,X,174,size)
  }
  c.save()
  c.globalAlpha=.35
  const shore=document.createElement('canvas')
  shore.width=canvas.width;shore.height=Math.ceil(174*px)
  shore.getContext('2d')!.drawImage(canvas,0,0)
  for(let n=0;n<59;n++){
    const y=172+n,wave=Math.floor(3*Math.sin(n*12+r()*5))+1
    c.drawImage(shore,0,Math.round((171-n*.84)*px),canvas.width,Math.ceil(px*1.6),wave,y,w,1.35)
    c.globalAlpha*=.978
  }
  c.restore()
  spot(c,sx,205,116,65,'#ffdc8c',.73)
  for(let i=0;i<870;i++){
    const x=mix(-9,1001),y=mix(174,h)
    rect(x,y,mix(1,18),mix(.28,1.2),r()<.63?'#f6f2db66':'#36757040')
  }
  for(let j=0;j<77;j++)rect(sx+mix(-19,19)+r()*9*Math.cos(j),mix(187,237),mix(1,13),r()*.95,'#fffbcbcc')
  dock(161,174)
  dock(792,175)
  for(let j=0;j<4;j++)tree(j*12-8,247-j*3,mix(32,60),j%2?day:pine)
  for(let j=0;j<9;j++)tree(1012-j*8,244+j*2,mix(35,64)-j*1.4,j%3?pine:gold)
  rushes(5,48,62);rushes(931,61,74)
  const haze=gradient(0,0,0,h,'#fff4d511','#f5ecce04','#ffecb20e')
  rect(0,0,w,h,haze)
}
