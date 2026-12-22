import {canvasSurface,colors,getMaster} from './art.ts'
import type {WorkOrder} from './art.ts'
import {num} from '../../shared/format.ts'

export type Proof=WorkOrder & {
  days:number,prior:number|null,target:number,passed:boolean,note:string
  provider:string,owner:string,area:string,code:string,demo:boolean,hours?:number
}
const serif='"Noto Serif SC Variable","SimSun",serif'
const sans='"Noto Sans SC Variable","Microsoft YaHei",sans-serif'
type Context=CanvasRenderingContext2D

function impression(c:Context,passed:boolean){
  c.save()
  const ink=passed?'#126249':'#b13a22'
  c.strokeStyle=c.fillStyle=ink;c.rotate(passed?-.194:.18)
  for(const r of [53,49.5]){
    c.beginPath();c.lineWidth=r===53?2.6:1.1;c.arc(0,0,r,0,Math.PI*2);c.stroke()
  }
  c.textAlign='center'
  c.font='620 17px '+sans;c.fillText('验　收',0,-22)
  c.beginPath();c.moveTo(-38,-14);c.lineTo(38,-14);c.stroke()
  c.font='780 '+(passed?32:26)+'px '+serif
  c.fillText(passed?'通过':'未通过',0,16)
  c.beginPath();c.moveTo(-37,24);c.lineTo(37,24);c.stroke()
  c.beginPath();c.arc(1,34,3,0,Math.PI*2);c.fill()
  for(const n of [-1,1]){c.beginPath();c.arc(n*13,33,1.7,0,Math.PI*2);c.fill()}
  let seed=87
  const rand=()=>{seed=(Math.imul(seed,69069)+1)>>>0;return seed/4294967296}
  c.fillStyle='#fff9e6'
  for(let i=0;i<1180;i++){
    c.globalAlpha=.2+.75*rand()
    c.fillRect(113*rand()-56,113*rand()-56,1.34*rand(),.34+1.63*rand())
  }
  c.restore()
}
function mark(c:Context){
  c.save();c.translate(69,115);c.scale(.99,.99)
  c.fillStyle='#145b4a'
  for(const data of [
    'M2 18C12 20 11 8 20 8C28 8 29 16 40 12C34 19 30 20 23 16C14 10 12 23 2 18Z',
    'M1 23C13 26 14 14 23 20C29 24 32 22 41 18C34 28 28 28 21 25C15 22 9 31 1 23Z',
    'M4 29C15 33 15 25 23 29C27 31 32 29 37 27C30 35 25 34 21 33C14 31 12 36 4 29Z'
  ])c.fill(new Path2D(data))
  c.fillStyle='#d78350';c.beginPath();c.arc(30.5,8,3.25,0,Math.PI*2);c.fill()
  c.restore()
}

/** The second plate of the laminate is always set from the actual review. */
export function receiptPlate(p:Proof){
  const c=canvasSurface(1024,1408).getContext('2d')!
  c.scale(2,2)
  const ix=p.style%4,palette=colors[ix]
  const ink='#163d36',tone=ix===0?'#874d21':ix===2?'#8b492e':'#155943'
  const mid='#4d6051'
  const border='#aeb293'
  const text=(value:string,x:number,y:number,size:number,weight:number=500,color=ink,align:CanvasTextAlign='left',font=sans,w=400)=>{
    c.font=weight+' '+size+'px '+font;c.fillStyle=color;c.textAlign=align
    c.fillText(value,x,y,w)
  }
  const rule=(top:number,dash=false,color=border)=>{
    c.save();c.beginPath();c.moveTo(73,top);c.lineTo(439,top)
    if(dash)c.setLineDash([4,4])
    c.strokeStyle=color;c.lineWidth=1.35;c.stroke();c.restore()
  }
  c.fillStyle=palette[2];c.fillRect(0,0,512,704)
  c.drawImage(getMaster(p),490,0,522,1160,0,0,512,704)
  const sheen=c.createLinearGradient(0,0,512,420)
  sheen.addColorStop(0,'#fff5c299');sheen.addColorStop(.6,'#faf4de18');sheen.addColorStop(1,'#10231242')
  c.fillStyle=sheen;c.fillRect(0,0,512,704)
  const paper=c.createLinearGradient(0,0,500,500)
  paper.addColorStop(0,'#fff9e6');paper.addColorStop(.6,'#fffdf1');paper.addColorStop(1,'#f4f0db')
  c.strokeStyle='#ffedc3';c.lineWidth=1.3;c.strokeRect(36,84,440,514)
  c.beginPath();c.roundRect(42,90,428,502,5);c.fillStyle=paper;c.fill()
  c.strokeStyle=tone;c.lineWidth=1;c.strokeRect(48,96,416,490)
  mark(c)
  text('梦泽',117,145,26,720,ink,'left',serif)
  text(p.demo?'演练回单':'试单回单',437,144,20,580,tone,'right')
  rule(163,false,tone)
  text(p.name,72,219,39,670,ink,'left',serif,351)
  text(p.title+'　·　共享打样',74,255,21,470,mid,'left',sans,345)
  rule(276,true)
  text('原来等样',74,313,21,530,mid)
  text('这次交样',286,313,21,530,mid)
  const size=String(num(p.days)).length>3?48:62
  text(num(p.prior),73,379,size,620,'#52635a','left',sans,107)
  text('天',Math.min(186,82+c.measureText(num(p.prior)).width),375,22,520,mid)
  text(num(p.days),285,379,size,710,p.days>p.target?'#ad5224':'#116750','left',sans,107)
  text('天',Math.min(398,294+c.measureText(num(p.days)).width),375,22,520,p.days>p.target?'#ad5224':'#116750')
  c.strokeStyle='#9e935b';c.lineWidth=3;c.lineJoin='round'
  c.beginPath();c.moveTo(222,357);c.lineTo(263,357);c.moveTo(249,345);c.lineTo(263,357);c.lineTo(249,369);c.stroke()
  rule(401,true)
  text('承印',74,441,20,480,mid)
  text(p.provider,137,441,23,590,ink,'left',sans,179)
  text('目标',74,480,20,480,mid)
  text(num(p.target)+' 天内交样',137,480,22,570,ink,'left',sans,179)
  text('经办',74,519,20,480,mid)
  text(p.owner,137,519,22,570,ink,'left',sans,174)
  c.save();c.translate(384,476);impression(c,p.passed);c.restore()
  rule(536)
  text('样号  '+p.code,74,568,18,520,mid,'left',sans,269)
  text(p.hours==null?'初 样':num(p.hours)+' 机时',437,568,18,520,mid,'right')
  c.fillStyle=palette[4];c.fillRect(0,663,512,41)
  c.fillStyle=ix===0?'#56371c':'#123f32'
  c.fillRect(86,607,340,40)
  text(p.area+'　·　共 享 打 样',256,635,20,580,'#ffefc7','center',serif,296)
  return c.canvas
}
