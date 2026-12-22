import {seed,spot,line,tau} from '../model/bank.ts'
import {countySeed} from '../model/valley.ts'

/** The riverbank is the stationary rear plane of the delivery clock. */
export function riverside(el:HTMLCanvasElement,region:string){
  const c=el.getContext('2d')
  if(!c)return
  const w=840,h=328,k=2.5
  el.width=w*k;el.height=h*k
  c.scale(k,k)
  const rand=seed(countySeed(region)+771)
  const g=(y1:number,y2:number,...colors:string[])=>{
    const r=c.createLinearGradient(0,y1,0,y2)
    colors.forEach((col,i)=>r.addColorStop(i/(colors.length-1),col));return r
  }
  function rect(x:number,y:number,w:number,h:number,col:string|CanvasGradient){
    c!.fillStyle=col;c!.fillRect(x,y,w,h)
  }
  function ellipse(x:number,y:number,rx:number,ry:number,fill:string,rot=0){
    c!.beginPath();c!.ellipse(x,y,rx,ry,rot,0,tau);c!.fillStyle=fill;c!.fill()
  }
  function shape(p:string,col:string|CanvasGradient,weight=0){
    const z=new Path2D(p)
    if(weight){c!.strokeStyle=col;c!.lineWidth=weight;c!.stroke(z)}
    else{c!.fillStyle=col;c!.fill(z)}
  }
  rect(0,0,w,178,g(0,107,'#cee9e7','#eef3dd','#fff3cd'))
  spot(c,364,59,198,98,'#fff5d5',.89)
  ellipse(361,56,31,31,'#ffde9b')
  spot(c,361,56,76,75,'#fffad6',.6)
  for(let i=0;i<173;i++){
    const x=rand()*w,y=5+rand()*80
    c.globalAlpha=.08+rand()*.39
    ellipse(x,y,rand()*67+8,.28+rand()*1.66,'#fffbe7',.024*Math.cos(x*.11))
  }
  c.globalAlpha=1
  for(let j=0;j<4;j++){
    c.beginPath();c.moveTo(-3,126)
    const phase=rand()*7
    for(let x=-2;x<w+6;x+=2){
      const f=x/90+phase
      const d=8*Math.cos(f)+11*Math.sin(f*.87+j)+9*Math.cos(1.69*f-j*.6)+3*Math.sin(f*5.4)+2*Math.sin(11*f)+1.2*rand()
      c.lineTo(x,48+j*15+d*(1-j*.18))
    }
    c.lineTo(w+8,124);c.closePath();c.fillStyle=['#bdd6c978','#abccbf97','#81b3a794','#6ba89d87'][j];c.fill()
  }
  rect(0,52,w,54,g(52,106,'#fff3d200','#fff4d57a'))
  // Distant residential blocks, workshops and one cooling tower.
  for(let i=0;i<55;i++){
    const x=129+rand()*780
    const scale=1-.74*Math.exp(-((x-428)**2)/14920)
    const ww=4+rand()*16,y=106-rand()*37*scale
    const tint=rand()<.47?'#e4e8d4':'#d2dfd3'
    rect(x,y,ww,111-y,tint);rect(x+ww*.65,y,ww*.35,111-y,'#9fbdb4')
    rect(x-.6,y,ww+1.2,1.21,'#f4f0d7')
    if(i%3===1)rect(x+ww*.18,y-2.3,ww*.55,2.3,'#aecbbf')
    if(i%3!==0)for(let yy=y+4;yy<107;yy+=3.61){
      rect(x+1,yy,ww*.5,1.46,'#b5cdc0')
      rect(x+ww*.78,yy,ww*.19,1.59,'#7fa59f')
    }
  }
  for(let i=0;i<680;i++){
    const x=rand()*w,y=109-rand()*8
    ellipse(x,y,rand()*7.5,rand()*4.8,rand()<.43?'#659c84':'#8eb087')
  }
  rect(0,108,w,4,'#a7b592')
  rect(0,112,w,50,g(112,161,'#9bcaba','#a9d4c5','#74b2a9'))
  for(let i=0;i<3650;i++){
    const x=rand()*w,y=112+rand()*53,r=rand()
    rect(x,y,rand()*(y-105)*.32,.32+.82*rand(),r>.66?'#eaf3d66a':r>.35?'#6aa5a143':'#cdf0d94d')
  }
  spot(c,360,133,104,37,'#ffecab',.51)
  for(let i=0;i<132;i++)rect(355+(rand()-rand())*89,112+rand()*53,1+rand()*16,.4+rand()*.55,'#fff6d6ad')
  // Arch railway bridge. Panels and hangers taper toward the opposite shore.
  c.save()
  c.translate(395,109);c.scale(.85,.85)
  for(let i=0;i<4;i++){
    const x=118*i
    rect(x,3,9,15,'#59867b');rect(x+2,3,8,14,'#a6b89f')
    rect(x-3,1,16,4,'#50756b')
    rect(x,18,7,7,'#48816e36')
    if(i===3)break
    c.save();c.translate(x+4,0)
    shape('M0 1Q59 -58 118 1','#739689',3.1)
    shape('M0 0Q59 -59 118 0','#fcf6cc',1.55)
    shape('M5 1Q63 -58 123 1','#67978c',1.1)
    for(let n=1;n<13;n++){
      const t=n/13,xx=t*118,yy=-118*t*(1-t)
      line(c,[xx,yy,xx,0],'#6c9489',.84)
      line(c,[xx,yy,xx+6,yy+.51],'#779b88',.97)
    }
    c.restore()
  }
  rect(-167,-2,760,4,'#6b9283')
  rect(-167,-3,760,1.45,'#fff2c3')
  for(let i=-22;i<80;i++)rect(i*7,-5.5,.73,2.7,'#578d84')
  rect(-167,-5.9,742,.68,'#97b19a')
  c.restore()
  // A quiet freight barge with a wheelhouse.
  c.save();c.translate(531,135);c.scale(.8,.8)
  shape('M-53 -8L53 -6L48 0L-45 1Z','#3e716d')
  shape('M-48 -2L52 -3L48 0L-45 1Z','#b36d43')
  rect(-27,-13,57,6,'#b27f45');rect(-22,-12,43,3,'#daac71')
  rect(-39,-24,14,16,'#fff5d6');rect(-42,-25,20,2,'#436b65')
  rect(-38,-21,11,3.6,'#507b77');rect(-33,-33,1.27,9,'#73958b')
  for(let i=0;i<19;i++)rect(-77+rand()*141,2.2+rand()*4.3,rand()*11,.57,'#f3f5d88f')
  c.restore()
  rect(0,156,w,37,g(156,184,'#568b6a','#91b371','#c4c98e'))
  function tree(x:number,y:number,height:number,gold=false){
    const colors=gold?['#716e33','#a9862c','#dfa942','#ffc75a','#ffe092']:
      ['#275e48','#428259','#689f56','#9fbd5a','#c9d372']
    const scale=height/50
    c!.save();c!.translate(x,y);c!.scale(scale,scale)
    line(c!,[-1,1,-1,-27,1,-38],'#76613e',2.35)
    line(c!,[.55,0,.55,-30],'#b8a267',1.08)
    for(let m=0;m<6;m++){
      const ax=(m<3?-1:1)*(rand()*11+3),ay=-20-rand()*18
      line(c!,[0,-6-rand()*17,ax,ay],'#6a5636',1)
      ellipse(ax,ay,7+rand()*5,10+rand()*5,colors[0])
      for(let j=1;j<5;j++){
        for(let i=0;i<12;i++){
          const ang=rand()*tau,r=rand()*9
          ellipse(ax+Math.sin(ang)*r-j*.8,ay+Math.cos(ang)*r*.87-j*1.37+2.9,rand()*3.3+.55,rand()*3.1+.84,colors[j])
        }
      }
    }
    c!.restore()
  }
  for(let i=0;i<27;i++){
    const x=rand()*w
    tree(x,172,17+rand()*18,rand()>.75)
  }
  for(const [x,y,s,gold] of [[80,174,84],[195,174,74],[244,177,50,1],[271,178,32],[719,169,38],[751,179,56],[775,177,46,1],[823,175,82],[865,177,69]])tree(x,y,s,!!gold)
  for(let i=0;i<700;i++)ellipse(rand()*w,164+rand()*12,2+rand()*5,1+rand()*3,['#346e50','#a1bb5d','#628f51','#4a8354','#e0cb6c'][i%5])
  // Fence, expansion joints, curb stones and the scaled time ruler.
  rect(0,175,w,9,g(175,184,'#ece0b2','#a59e82','#7c8671'))
  rect(0,184,w,83,g(184,267,'#b0b7a7','#a4ab99','#8b998d','#8a9789'))
  rect(0,158,w,1.8,'#375e56')
  rect(0,159,w,1.25,'#ebdfac')
  rect(0,167,w,1.45,'#356653')
  for(let i=0;i<37;i++){
    const x=i*24.15
    rect(x,156,3.9,19.4,'#3d6a57');rect(x+.3,156,1.4,19.4,'#7f9671')
    rect(x-.35,155,4.4,2.1,'#d4ba6d')
    rect(x,176,1,7,'#615939')
    line(c,[x,184,x+59,266],'#51614b24',.91)
  }
  for(let i=0;i<8400;i++)rect(rand()*w,184+rand()*84,rand()*1.6,.21+rand()*.64,rand()>.45?'#fff4c743':'#314f3923')
  rect(0,194,w,2.5,'#edd49b')
  rect(0,197,w,.96,'#64573560')
  for(let i=0;i<16;i++)rect(i*56,225,31,2.8,'#f4f0da96')
  rect(0,253,w,2.1,'#f5e7b8')
  rect(0,266,w,4,'#647c69')
  rect(0,270,w,58,g(270,328,'#f2eedb','#fff9e8','#edead7'))
  rect(0,270,w,1.6,'#fffbed')
  for(let i=0;i<24800;i++){
    rect(rand()*w,rand()*h,.32+rand()*.42,.38+rand()*.7,rand()>.5?'#fffdda28':'#4d4f1521')
  }
}
