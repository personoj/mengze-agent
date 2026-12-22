import * as T from 'three'
import { canvasSurface } from './art.ts'

export function studioSky(){
  // HDR soft-box studio. Integrate light from broad paper screens, a narrow
  // overhead strip and warm tabletop bounce in latitude/longitude space.
  const w=384,h=192, data=new Float32Array(w*h*4)
  const boxes=[
    {n:new T.Vector3(-.68,.54,.46).normalize(),u:.5,v:.67,level:6.4,col:[1,.97,.86]},
    {n:new T.Vector3(.38,.77,-.53).normalize(),u:.78,v:.32,level:6.2,col:[.77,.92,1]},
    {n:new T.Vector3(.9,.15,.35).normalize(),u:.24,v:1.25,level:4.3,col:[.91,1,.97]},
    {n:new T.Vector3(-.84,.04,-.56).normalize(),u:.64,v:.12,level:5.1,col:[1,.84,.65]},
    {n:new T.Vector3(.01,.19,1).normalize(),u:.7,v:.045,level:3.3,col:[1,.94,.8]},
    {n:new T.Vector3(.3,-.15,-1).normalize(),u:.34,v:.08,level:2.3,col:[1,1,1]},
  ].map(b=>{
    const right=new T.Vector3().crossVectors(b.n,new T.Vector3(0,1,0)).normalize()
    return {...b,right,up:new T.Vector3().crossVectors(right,b.n)}
  })
  const d=new T.Vector3()
  for(let j=0;j<h;j++){
    const theta=(j/h-.5)*Math.PI
    for(let i=0;i<w;i++){
      const phi=(i/w-.5)*Math.PI*2
      d.set(Math.cos(theta)*Math.cos(phi),Math.sin(theta),Math.cos(theta)*Math.sin(phi))
      const high=Math.pow(Math.max(0,d.y),1.6)
      const low=Math.pow(Math.max(0,-d.y),.5)
      const band=.043+.16*Math.max(0,d.z)+.18*Math.pow(Math.abs(d.y),.8)
      const pos=(j*w+i)*4
      data[pos]=band*.89+high*.72+low*.59
      data[pos+1]=band+high*.87+low*.56
      data[pos+2]=band*.94+high*.98+low*.48
      for(const b of boxes){
        const dn=b.n.dot(d)
        if(dn<=0)continue
        const x=Math.abs(b.right.dot(d))/dn/b.u,y=Math.abs(b.up.dot(d))/dn/b.v
        const edge=Math.max(x,y)
        if(edge>1.5)continue
        const glow=b.level*(Math.min(1,Math.max(0,(1-edge)*18))+.12*Math.exp(-3*edge))
        for(let k=0;k<3;k++)data[pos+k]+=glow*b.col[k]
      }
      data[pos+3]=1
    }
  }
  const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
  tex.mapping=T.EquirectangularReflectionMapping
  tex.needsUpdate=true
  return tex
}

function grain(){
  const c=canvasSurface(256,256).getContext('2d')!
  const im=c.createImageData(256,256)
  let seed=10145
  for(let i=0;i<im.data.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    im.data[i]=im.data[i+1]=im.data[i+2]=197+Math.floor(57*(seed/4294967296))
    im.data[i+3]=255
  }
  c.putImageData(im,0,0)
  const t=new T.CanvasTexture(c.canvas)
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(2.5,2.5)
  return t
}
export function finishes(){
  const noise=grain()
  const paint=(color:number,metal=.12,rough=.42)=>new T.MeshStandardMaterial({color,metalness:metal,roughness:rough,roughnessMap:noise})
  return {
    ivory:paint(0xe9e2ce,.115,.468),
    rim:paint(0xf3f0e6,.18,.43),
    trim:paint(0xb5b8a8,.18,.48),
    jade:paint(0x126c61,.34,.34),
    deep:paint(0x0d4e48,.32,.38),
    shadow:paint(0x0c302e,.27,.42),
    rubber:paint(0x253236,.12,.69),
    charcoal:paint(0x162424,.11,.49),
    key:paint(0x364847,.22,.38),
    chrome:paint(0xd3d9d5,.9,.21),
    steel:paint(0x91a39f,.85,.35),
    darkSteel:paint(0x566d6b,.81,.36),
    gold:paint(0xcf8936,.77,.29),
    orange:paint(0xd56a27,.36,.3),
    brass:paint(0xe5b568,.84,.23),
    red:paint(0xd44536,.23,.38),
    copper:paint(0xa66632,.7,.42),
    paper:paint(0xf9eac6,.02,.64),
    tube:paint(0xbd925e,.08,.64),
    pale:paint(0xe6dac5,.05,.49),
    glass:paint(0x0c3e3d,.39,.13),
    light:new T.MeshStandardMaterial({color:0x8bf7b6,emissive:0x27c982,emissiveIntensity:.63,roughness:.24}),
    warm:new T.MeshStandardMaterial({color:0xffdec7,emissive:0xffaf52,emissiveIntensity:.66,roughness:.22}),
  }
}
export function faceMap(width:number,height:number,paint:(ctx:CanvasRenderingContext2D,w:number,h:number)=>void){
  const el=canvasSurface(width,height)
  paint(el.getContext('2d')!,width,height)
  const texture=new T.CanvasTexture(el)
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4
  return texture
}
export function stamp(name:string){
  return faceMap(960,126,(c,w,h)=>{
    c.fillStyle='#185d53'
    for(let i=0;i<3;i++){
      const y=35+i*24
      c.beginPath();c.moveTo(18,y);c.bezierCurveTo(43,y+19,57,y-25,83,y-9);c.quadraticCurveTo(103,y+3,129,y-5);c.bezierCurveTo(114,y+16,93,y+14,79,y+8);c.bezierCurveTo(50,y-4,39,y+35,18,y);c.fill()
    }
    c.beginPath();c.fillStyle='#ca783c';c.arc(105,15,8,0,Math.PI*2);c.fill()
    c.fillStyle='#134c47';c.textBaseline='middle'
    c.font='780 74px "Noto Serif SC Variable","SimSun",serif'
    c.fillText(name.slice(0,6),159,h/2+3)
    c.fillStyle='#60746b';c.font='550 42px "Noto Sans SC Variable","Microsoft YaHei",sans-serif'
    c.textAlign='right';c.fillText('数码打样　 03',w-12,h/2+3)
  })
}
export function paperEnd(){
  return faceMap(512,512,(c,w,h)=>{
    c.fillStyle='#efd9b5';c.fillRect(0,0,w,h)
    for(let r=42;r<257;r+=1.7){
      const f=((Math.sin(r*31)*41)%1+1)*.5
      c.strokeStyle='rgba('+(f>.5?'255,255,235':'158,117,71')+','+(.2+.3*f)+')'
      c.lineWidth=.85+f
      c.beginPath();c.arc(w/2,h/2,r,0,Math.PI*2);c.stroke()
    }
    const g=c.createLinearGradient(0,0,w,h)
    g.addColorStop(0,'#fff9dd30');g.addColorStop(.4,'#ffffff70');g.addColorStop(1,'#c09b6a36')
    c.fillStyle=g;c.fillRect(0,0,w,h)
  })
}
export function registration(){
  return faceMap(1536,80,(c,w,h)=>{
    c.fillStyle='#cfdbd8';c.fillRect(0,0,w,h)
    c.fillStyle='#2c4541';c.textAlign='center';c.font='600 30px sans-serif'
    for(let i=0;i<=140;i++){
      const x=20+i*(w-40)/140
      c.fillRect(x,h,2.5,i%10===0?-37:i%5===0?-26:-16)
      if(i%10===0)c.fillText(String(i),x,33)
    }
  })
}
export function contactMap(warm=false){
  return faceMap(128,128,c=>{
    const g=c.createRadialGradient(64,64,0,64,64,64)
    g.addColorStop(0,warm?'#ffda8e':'#0a302b');g.addColorStop(.3,warm?'#ffba603a':'#0b231e99')
    g.addColorStop(.72,warm?'#ffea820f':'#27552e22');g.addColorStop(1,'#25372000')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
}
