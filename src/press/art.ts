/* All print masters are drawn at runtime. The same master supplies the moving
   sheet, order selectors and the delivered sample, with no raster dependencies. */
export type WorkOrder={id:string,name:string,style:number,active:boolean,title:string}
export function briefName(name:string,style:number){
  return ({'禾川食品':'谷物脆片','泽丰米业':'云梦香米','汀兰食品':'鲜切藕带'} as Record<string,string>)[name]??(name.slice(0,4)+'样')
}
type C=CanvasRenderingContext2D
export const colors=[
  ['#ffedb9','#f8c56a','#ec9843','#aa512b','#684428','#315c4e','#fff8d9'],
  ['#a2d8b2','#68b697','#2b9178','#0d6559','#104039','#193f3d','#ffe7ae'],
  ['#fff7dc','#fff6db','#f6e3bd','#D95B4B','#703327','#256552','#ffeecc'],
  ['#e3f2e3','#9accce','#6ab2bd','#276187','#162e4a','#144867','#fdf2c9']
]
export function canvasSurface(width:number,height:number){
  const el=document.createElement('canvas');el.width=width;el.height=height
  return el
}
function random(seed:number){
  let s=seed+1
  return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296}
}
function blob(c:C,x:number,y:number,rx:number,ry:number,color:string,angle=0){
  c.beginPath();c.ellipse(x,y,rx,ry,angle,0,2*Math.PI);c.fillStyle=color;c.fill()
}
function line(c:C,x:number,y:number,xx:number,yy:number,color:string,w=1){
  c.beginPath();c.moveTo(x,y);c.lineTo(xx,yy);c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
function path(c:C,curve:string,color:string,stroke=false,w=1){
  if(stroke){c.lineWidth=w;c.strokeStyle=color;c.stroke(new Path2D(curve))}
  else {c.fillStyle=color;c.fill(new Path2D(curve))}
}
function rice(c:C,x:number,y:number,scale:number,angle:number,bright:string,shadow:string){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale)
  path(c,'M1 2Q1 -205 119 -260Q167 -278 228 -242',bright,true,2)
  path(c,'M1 2Q-49 -155 -82 -195Q-26 -151 2 -29 M10 -88Q52 -159 111 -178Q43 -171 7 -98',bright)
  path(c,'M15 -103Q33 -213 -8 -249Q16 -192 15 -103',shadow)
  for(let i=0;i<14;i++){
    const u=i/13
    const dx=204*u+42,dy=-205-60*Math.sin(u*Math.PI*.89)-25*u
    line(c,dx-5,dy+4,dx+12,dy-11,bright,1.5)
    for(const side of [-1,1]){
      const cx=dx+12,cy=dy+side*(9+u*4),a=(u-.52)*.96+side*.59
      blob(c,cx+1.5,cy+1,11,4.4,shadow,a)
      blob(c,cx,cy,10,4,bright,a)
      line(c,cx,cy,cx+Math.cos(a)*18,cy+Math.sin(a)*18,bright,1.1)
    }
  }
  c.restore()
}
function lily(c:C,x:number,y:number,s:number,angle:number,paper:string,leaf:string){
  c.save();c.translate(x,y);c.scale(s,s);c.rotate(angle)
  const g=c.createRadialGradient(-22,-18,10,0,0,107);g.addColorStop(0,'#659e6e');g.addColorStop(1,leaf)
  c.beginPath();c.ellipse(0,0,108,64,0,.13,Math.PI*2-.3);c.lineTo(-10,2);c.closePath();c.fillStyle=g;c.fill()
  c.strokeStyle=paper;c.lineWidth=.9;c.globalAlpha=.66
  for(let i=1;i<28;i++){
    const t=.11+i*Math.PI*1.84/27
    c.beginPath();c.moveTo(-10,2);c.quadraticCurveTo(47*Math.cos(t)+3,31*Math.sin(t-.17),105*Math.cos(t),62*Math.sin(t));c.stroke()
    c.beginPath();c.moveTo(69*Math.cos(t),40*Math.sin(t));c.quadraticCurveTo(75*Math.cos(t),46*Math.sin(t),98*Math.cos(t+.08),60*Math.sin(t+.08));c.stroke()
  }
  blob(c,-10,2,6,4,paper)
  c.restore()
}
function lotus(c:C,x:number,y:number,s:number){
  c.save();c.translate(x,y);c.scale(s,s)
  path(c,'M0 0Q-16 113 8 250','#24674e',true,5)
  for(const r of [0,1])for(let j=-4;j<=4;j++){
    const i=j
    c.save();c.rotate(i*(r===0?.31:.375));c.scale(r?.84:1,r?.69:1)
    const g=c.createLinearGradient(0,-120,0,4)
    g.addColorStop(0,r?'#fff7ed':'#d75050');g.addColorStop(.5,r?'#ffc1a8':'#f6aa9a');g.addColorStop(1,'#fff4d6')
    const p=new Path2D('M0 2 C-18 -13 -48 -62 0 -121 C42 -60 26 -20 0 2Z')
    c.fillStyle=g;c.fill(p);c.strokeStyle='#d67965';c.lineWidth=1.1;c.stroke(p)
    for(let k=-3;k<=3;k++){
      c.beginPath();c.moveTo(0,-6);c.quadraticCurveTo(k*8,-66,0,-113);c.strokeStyle='#d8706477';c.lineWidth=.8;c.stroke()
    }
    c.restore()
  }
  blob(c,0,-12,16,9,'#fac46b')
  c.restore()
}
function heron(c:C,x:number,y:number,s:number){
  c.save();c.translate(x,y);c.scale(s,s)
  path(c,'M0 3Q12 -13 23 2L37 -3Q25 9 14 8L-8 7L-44 3L-18 2Z','#ffffe6')
  path(c,'M0 3Q-41 -16 -57 -32Q-55 -2 -17 2L-6 3Q8 -12 10 -45Q-7 -36 -18 -14L-9 3Z','#fffbe6')
  path(c,'M24 0L47 -5L25 3Z','#bb5726')
  line(c,-33,3,-69,6,'#305550',1.8);line(c,-30,5,-64,11,'#305550',1.8)
  c.restore()
}
function seal(c:C,x:number,y:number,word:string){
  c.save();c.translate(x,y);c.rotate(-.035)
  c.fillStyle='#b64331';c.fillRect(-25,-6,50,82)
  c.lineWidth=1.35;c.strokeStyle='#ffe1a6';c.strokeRect(-22,-3,44,76)
  c.font='650 30px "Noto Serif SC Variable",serif'
  c.fillStyle='#fff4d8';c.textAlign='center'
  for(let i=0;i<2;i++)c.fillText(word[i]||'印',0,31+i*32)
  c.restore()
}
function landscape(c:C,ix:number,rand:()=>number,pal:string[]){
  const gold=ix===0
  const sky=c.createLinearGradient(0,0,0,690)
  sky.addColorStop(0,pal[0]);sky.addColorStop(.36,pal[1]);sky.addColorStop(1,pal[2])
  c.fillStyle=sky;c.fillRect(0,0,512,690)
  const sunX=355
  blob(c,sunX,186,78,78,ix===2?'#e99a7d':pal[6])
  c.beginPath();c.ellipse(sunX,186,86,86,0,0,Math.PI*2)
  c.strokeStyle=pal[6];c.lineWidth=1.3;c.stroke()
  c.globalAlpha=.7
  for(let i=0;i<57;i++){
    const x=rand()*510,y=85+rand()*171
    line(c,x,y,x+rand()*57,y,pal[6],.45+rand()*.75)
  }
  c.globalAlpha=1
  for(let i=0;i<6;i++){
    c.beginPath();c.moveTo(-5,690)
    const y=285+i*39
    for(let x=-5;x<=520;x+=3){
      const t=x/500
      c.lineTo(x,y+32*Math.sin(t*7+2*i)+21*Math.cos(t*11+i)+6*Math.sin(t*41+i*5)+rand()*4)
    }
    c.lineTo(520,690);c.closePath();c.globalAlpha=.20+.074*i
    c.fillStyle=ix===2?['#dbbf90','#97b39c','#729785','#56816c','#246951','#004b4d'][i]:pal[i<3?3:4];c.fill();c.globalAlpha=1
  }
  for(let i=0;i<170;i++){
    const x=rand()*505,y=308+rand()*220
    c.globalAlpha=.1+.4*rand()
    line(c,x,y,x+2+rand()*23,y,pal[6],rand()*1.6+.7)
  }
  c.globalAlpha=1
  if(ix!==2){
    path(c,'M0 523C173 497 470 492 530 369V690H0Z',gold?'#a6632f':'#145954')
    for(let i=0;i<13;i++){
      const a=i/12
      const y=554+79*a
      c.lineWidth=i%3===0?2.3:1
      c.strokeStyle=pal[5]===pal[4]?pal[6]:i%3==0?pal[6]:'#f9d991aa'
      c.beginPath();c.moveTo(-6,y)
      c.bezierCurveTo(120,483+216*a,296,673-164*a,525,403+215*a)
      c.stroke()
    }
    rice(c,288,573,.86,-.14,pal[6],gold?'#a65528':'#1d6f58')
    rice(c,386,567,.74,-.28,'#e7b552',pal[3])
    rice(c,224,580,.56,.07,pal[6],pal[4])
    if(!gold){heron(c,345,218,.73);heron(c,426,261,.53)}
  }else{
    lily(c,355,460,1.38,-.31,pal[6],'#24705c')
    lily(c,490,321,.79,-.1,pal[6],'#47876d')
    lotus(c,374,380,1.07)
    lily(c,118,573,1.51,.15,pal[6],'#1b644e')
    lily(c,410,580,1.24,.12,pal[6],'#2e644f')
    lotus(c,205,562,.57)
  }
}
export function printMaster(job:WorkOrder){
  const c=canvasSurface(1024,1408).getContext('2d')!
  c.scale(2,2)
  const ix=job.style%4, pal=colors[ix],rand=random(471+ix)
  landscape(c,ix,rand,pal)
  const column=c.createLinearGradient(0,34,0,462)
  const deep=ix===1||ix===3
  column.addColorStop(0,deep?'#115c4f':'#fff7dd');column.addColorStop(1,deep?'#14463b':'#fff1c7')
  c.beginPath();c.roundRect(45,55,121,407,6);c.fillStyle=column;c.fill()
  c.strokeStyle=deep?'#f6d480':'#967135';c.lineWidth=1.7;c.strokeRect(51,61,109,395)
  c.fillStyle=deep?'#ffefc2':'#21483c'
  c.font='750 66px "Noto Serif SC Variable","SimSun",serif'
  c.textAlign='center'
  const chars=Array.from(job.title).slice(0,4)
  chars.forEach((l,i)=>c.fillText(l,106,149+i*77))
  c.font='550 22px "Noto Sans SC Variable","Microsoft YaHei",sans-serif'
  c.fillText('初 样',106,435)
  seal(c,216,78,job.name.slice(0,2))
  c.fillStyle=ix===1?'#164a40':ix===0?'#8b4822':ix===2?'#294e3e':'#153f58'
  c.fillRect(25,590,462,63)
  line(c,28,593,484,593,pal[6],.9)
  line(c,140,600,142,643,pal[6],1)
  c.fillStyle=pal[6];c.font='620 23px "Noto Serif SC Variable","SimSun",serif';c.textAlign='left'
  c.fillText(job.name.slice(0,4),38,630)
  for(let i=0;i<38;i++)line(c,165+i*4.3,609,165+i*4.3,633,pal[6],.7+rand()*2.3)
  c.font='500 16px "Noto Sans SC Variable","Microsoft YaHei",sans-serif'
  c.textAlign='right';c.fillText('试 印　0'+(ix+1),467,627)
  c.strokeStyle=pal[6];c.lineWidth=2;c.strokeRect(22,27,468,629)
  c.fillStyle=pal[4];c.fillRect(0,672,512,32)
  for(let i=0;i<19000;i++){
    const x=rand()*512,y=rand()*704
    c.globalAlpha=rand()*.115;c.fillStyle=rand()<.55?'#fffadb':'#291f12'
    c.fillRect(x,y,rand()*2.4+.45,rand()*1.4+.6)
  }
  c.globalAlpha=1
  return c.canvas
}
const masters=new Map<string,HTMLCanvasElement>()
export function getMaster(job:WorkOrder){
  const key=job.name+job.style+job.title
  if(!masters.has(key)){
    if(masters.size>24)masters.delete(masters.keys().next().value!)
    masters.set(key,printMaster(job))
  }
  return masters.get(key)!
}
export const trimRatio=.027
export function paintFilm(c:C,orders:WorkOrder[],focus=-1){
  const w=c.canvas.width,h=c.canvas.height,n=Math.max(1,orders.length),gutter=w*trimRatio
  const channel=(w-2*gutter)/n
  c.fillStyle='#f4f0db';c.fillRect(0,0,w,h)
  const rand=random(27)
  for(let k=0;k<n;k++){
    const x=gutter+channel*k
    const o=orders[k]
    if(!o)continue
    c.save()
    c.globalAlpha=o.active?(focus===-1||focus===k?1:.55):.07
    c.imageSmoothingQuality='high';c.drawImage(getMaster(o),x+.008*channel,h*.017,channel*.984,h*.966)
    c.restore()
    if(!o.active){
      c.save();c.strokeStyle='#92a698';c.lineWidth=2.8;c.setLineDash([12,12]);c.strokeRect(x+channel*.05,h*.05,channel*.9,h*.9)
      c.fillStyle='#729182';c.font='500 '+Math.min(46,channel*.092)+'px sans-serif';c.textAlign='center';c.fillText('暂不排入',x+channel*.5,h*.51)
      c.restore()
    }
    if(k===focus){
      c.save()
      c.fillStyle='#fff7d1'
      c.lineJoin='round';c.lineCap='round'
      for(const side of [-1,1])for(const end of [-1,1]){
        const xx=x+channel*(side===-1?.05:.95),yy=h*(end===-1?.05:.95)
        for(const [color,weight] of [['#0c624b',16],['#fffcea',7]] as const){
          c.strokeStyle=color;c.lineWidth=weight
          c.beginPath();c.moveTo(xx-side*channel*.082,yy);c.lineTo(xx,yy);c.lineTo(xx,yy-end*channel*.082);c.stroke()
        }
      }
      c.restore()
    }
    if(k>0){c.save();c.strokeStyle='#758676';c.setLineDash([5,8]);c.lineWidth=1;c.beginPath();c.moveTo(x,0);c.lineTo(x,h);c.stroke();c.restore()}
  }
  for(let side=0;side<2;side++){
    const x=side?w-gutter*.73:gutter*.28
    for(let i=0;i<8;i++){
      const y=h*.13+h*.035*i
      c.fillStyle=['#315756','#d5943e','#d37165','#8cb090','#21777a','#e3c884','#272c2b','#d1e2d5'][i]
      c.fillRect(x,y,gutter*.48,h*.024)
    }
    line(c,x+gutter*.24,h*.48,x+gutter*.24,h*.77,'#2a4239',1.2)
    line(c,x-gutter*.1,h*.61,x+gutter*.58,h*.61,'#2a4239',1.2)
    for(let j=0;j<25;j++){
      c.fillStyle='#36443b';c.fillRect(x,h*.84+j*h*.004,gutter*.48,1+rand()*2.2)
    }
  }
  for(let i=0;i<8;i++)line(c,0,h*(.004+.001*i),w,h*(.004+.001*i),i%2?'#dedcc6':'#f8f7eb',1)
}
