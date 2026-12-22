import { Solid } from './solid.ts'
import { plantTint } from './plan.ts'
import type { Parcel, Table } from './plan.ts'

export const shades={oil:'#1a4544',reed:'#377f6d',brass:'#eeb450',cream:'#faf6df',steel:'#5d797d',iron:'#45585a',snow:'#fcfbeb',fog:'#c6d3c5',glass:'#528387',inst:'#63817a'}
const {oil,reed,brass,cream,steel,iron,snow,fog,glass,inst}=shades

export function truck(s:Solid,x:number,z:number,rotation:number,tone:string,small=false){
  s.at(x,0,z,rotation,()=>{
    const w=small?1.2:1.57,L=small?1.42:2.74
    s.pad(0,.29-L*.26,w*1.23,L+1.69,.69)
    s.block(0,.52,w,.91+L,.22,.29,iron)
    s.block(0,1.03,w+.04,1.13,.49,.85,tone)
    s.block(0,1.57,w*.84,.09,.775,.45,oil)
    s.block(0,1.65,w*.84,.06,.49,.19,iron)
    s.block(0,1.02,w+.09,1.14,1.34,.11,tone)
    s.block(0,1.66,w+.05,.08,.35,.14,fog)
    s.block(0,-.14-L/2+.42,w+.1,L,.54,small?.86:1.32,cream)
    s.block(0,-.14-L/2+.42,w+.15,L+.04,small?1.38:1.83,.073,tone)
    for(let i=0;i<3;i++)s.block(0,1.699,w*.42,.076,.42+.087*i,.038,'#95a19b')
    for(const side of [-1,1]){
      s.block(side*w*.55,1.485,.09,.144,.85,.265,iron)
      s.block(side*.307*w,1.62,.025,.043,1.02,.19,glass)
      s.block(side*.33*w,1.7,.26,.08,.53,.14,'#fff3b6')
      s.block(side*w*.5,1.13,.055,.61,.82,.4,glass)
      for(const p of [1.09,.96-L]){
        const axle=side*w*.43
        for(let j=0;j<9;j++){
          const a=j/9*2*Math.PI,b=(j+1)/9*2*Math.PI
          const face=axle+.176*side
          const p1:[number,number,number]=[face,.329+.317*Math.cos(a),p+.317*Math.sin(a)]
          const p2:[number,number,number]=[face,.329+.317*Math.cos(b),p+.317*Math.sin(b)]
          s.tri(p1,p2,[face,.329,p],'#142727')
          s.quad(p1,p2,[axle-.105*side,p2[1],p2[2]],[axle-.105*side,p1[1],p1[2]],'#283334')
        }
        s.block(side*(w*.43+.184),p,.025,.25,.1,.24,steel)
      }
      s.block(side*(w*.5+.06),.28-L/2,.016,L*.82,.77,.19,tone)
      if(!small)s.block(side*(w*.5+.061),.28-L/2,.022,L*.57,1.1,.21,'#eaaf54')
    }
  })
}
function dock(s:Solid,x:number,z:number,open:boolean,trim:string){
  s.block(x,z+.03,2.5,.14,.02,2.5,'#3e5352')
  s.block(x,z+.16,2.3,.1,.11,2.25,open?'#213e3a':'#8c9b93')
  for(let j=0;j<(open?3:7);j++)s.block(x,z+.224,2.25,.04,2.28-.299*j,.064,'#a9b8a9')
  for(const k of [-1,1]){
    s.block(x+k*1.25,z+.18,.15,.22,0,2.6,cream)
    s.block(x+1.07*k,z+.55,.115,.115,0,.92,brass)
    for(let j=0;j<2;j++)s.block(x+1.07*k,z+.55,.13,.13,.27+j*.39,.15,iron)
  }
  s.block(x,z+.61,3.2,1.66,2.63,.14,trim)
  s.block(x,z+1.41,3.27,.102,2.45,.22,'#f2c471')
  s.slab(x,z+1.1,2.12,1.65,.08,'#9caba1')
}
function ribbon(s:Solid,w:number,h:number,z:number,stories:number,trim:string){
  const count=Math.max(3,Math.floor(w/1.26))
  const d=(w-.9)/count
  for(let i=0;i<stories;i++){
    const y=h+.98+i*1.65
    s.block(0,z+.029,w-.8,.14,y-.52,1.05,'#284b4d')
    for(let k=0;k<count;k++){
      const x=-w/2+.45+(k+.5)*d
      s.block(x,z+.12,d-.1,.065,y-.45,.86,s.random()<.12?'#e5c991':s.random()<.3?'#86b3ae':'#59918f')
      s.block(x-d*.46,z+.18,.056,.04,y-.48,.98,cream)
      if(k%4===0)s.block(x,z+.159,d-.18,.045,y+.14,.06,trim)
    }
    s.block(0,z+.175,w-.47,.36,y-.6,.12,snow)
  }
}
function fan(s:Solid,x:number,z:number,y:number,k=1){
  s.block(x,z,1.56*k,1.26*k,y,.41*k,'#ccd2c2')
  s.cylinder(x,z,.49*k,.124*k,y+.4*k,steel,10)
  s.cylinder(x,z,.31*k,.051*k,y+.524*k,iron,10)
  for(let i=-1;i<=1;i++)s.slab(x,z+i*.19*k,.76*k,.055*k,y+.58*k,'#b0bdb5')
}
function roof(s:Solid,w:number,d:number,y:number,dy:number,col:string){
  const half=w/2+.42,L=d/2+.34
  for(const k of [-1,1]){
    s.quad([-half,y+dy,0],[half,y+dy,0],[half,y,k*L],[-half,y,k*L],col,k===1?1.02:.97)
    s.beam([-half,y,k*L],[half,y,k*L],.2,cream)
    for(let j=.25;j<w+.5;j+=.83){
      const xx=j-half
      s.beam([xx,y+dy+.073,0],[xx,y+.06,k*L],.067,col)
    }
    for(const side of [-half,half]){
      s.tri([side,y,0],[side,y+dy,0],[side,y,k*L],cream)
      s.beam([side,y+dy+.1,0],[side,y+.06,k*L],.16,cream)
    }
    const spans=Math.max(1,Math.floor(w/4))
    const dist=(w-1)/spans
    for(let j=0;j<spans;j++){
      const x=-w/2+dist*j+.79,dx=Math.min(1.42,dist*.56)
      const z0=k*L*.24,z1=k*L*.66
      const y0=y+dy*.76+.15,y1=y+dy*.34+.15
      s.quad([x,y0,z0],[x+dx,y0,z0],[x+dx,y1,z1],[x,y1,z1],'#a9c6b9')
      s.beam([x,y0,z0],[x,y1,z1],.088,cream);s.beam([x+dx,y0,z0],[x+dx,y1,z1],.088,cream)
      s.beam([x,(y0+y1)/2,(z0+z1)/2],[x+dx,(y0+y1)/2,(z0+z1)/2],.056,steel)
    }
  }
  s.block(0,0,w+1,.22,y+dy+.04,.18,snow)
  s.block(0,0,w-.58,1.08,y+dy+.16,.37,col)
  for(let i=1;i<w-1;i+=3.4)s.block(i-w/2,.57,.72,.05,y+dy+.21,.23,'#294447')
  s.block(0,0,w-.41,1.2,y+dy+.5,.08,fog)
}
function factory(s:Solid,x:number,z:number,w:number,d:number,h:number,trim:string,lanes:number,doors=3){
  s.at(x,.08,z,0,()=>{
    s.pad(0,0,w,d,.58)
    s.block(0,0,w+.28,d+.28,0,.38,inst)
    s.block(0,0,w,d,.28,h-.28,cream)
    s.block(0,0,w+.05,d+.05,.4,.53,trim)
    for(let i=.3;i<w;i+=.64)s.block(i-w/2,d/2,.06,.07,.9,h-.97,'#dcdcc8')
    ribbon(s,w,h-1.52,d/2,1,trim)
    for(let j=0;j<doors;j++)dock(s,-w/2+w/doors*(j+.5),d/2,j===1||j===0&&doors===1,trim)
    for(const side of [-1,1]){
      s.at(side*w/2,0,0,Math.PI/2*side,()=>{
        ribbon(s,d,h-1.58,0,1,trim)
        for(let q=1;q<d;q+=2.5)s.block(q-d/2,.085,.23,.22,.3,h-.25,fog)
        s.block(0,.1,d*.79,.22,1.87,.34,trim)
      })
    }
    s.block(0,0,w+.18,d+.18,h-.19,.25,trim)
    const step=d/lanes
    for(let j=0;j<lanes;j++)s.at(0,0,-d/2+step*(j+.5),0,()=>roof(s,w,step,h+.2,step*.165,trim))
  })
}
function office(s:Solid,x:number,z:number,w:number,d:number,stories:number,trim:string,admin=false){
  s.at(x,0,z,0,()=>{
    const h=1.43+stories*1.65
    s.pad(0,0,w,d,.55)
    s.block(0,0,w+.25,d+.24,.05,.25,'#a9b6a6')
    s.block(0,0,w,d,.3,h-.3,snow)
    ribbon(s,w,1.08,d/2,stories,trim)
    for(const side of [-1,1]){
      s.at(side*w/2,0,0,Math.PI*.5*side,()=>ribbon(s,d,1.07,0,stories,trim))
    }
    s.block(0,0,w+.1,d+.18,.32,.63,trim)
    s.block(0,d/2+.21,w*.35,.52,.18,1.91,glass)
    s.block(0,d/2+.25,.13,.53,.17,1.9,fog)
    s.block(0,d/2+.68,w*.51,1.84,2.06,.2,trim)
    for(const k of [-1,1])s.block(w*k*.225,d/2+1.3,.11,.11,0,2.18,cream)
    s.block(0,0,w+.34,d+.36,h-.08,.27,trim)
    s.block(0,0,w-.21,d-.15,h+.19,.09,inst)
    for(const k of [-1,1]){
      s.block(0,k*d*.5,w+.22,.18,h+.19,.3,snow);s.block(k*w*.5,0,.18,d,h+.19,.3,snow)
    }
    s.block(w*.23,-d*.2,w*.33,d*.41,h+.27,.99,cream)
    s.block(w*.23,-d*.2,w*.35,d*.45,h+1.22,.14,trim)
    fan(s,-w*.25,-d*.25,h+.3,.88);fan(s,-w*.25,d*.145,h+.29,.71)
    if(admin){
      s.block(-w*.38,0,.61,d+.6,.2,h+.57,'#d5d7c6')
      s.cylinder(w*.21,-d*.16,.07,2.7,h+1.35,steel,6)
      s.block(w*.21,-d*.16,.57,.1,h+3.45,.26,cream)
    }
  })
}
function silo(s:Solid,x:number,z:number,h:number,r:number,trim:string){
  s.pad(x,z,2.2*r,2.24*r,.61)
  s.cylinder(x,z,r+.19,.33,.06,'#7c847a')
  s.cylinder(x,z,r,h,.38,'#dbdfd5',20)
  for(const p of [.12,.68,.84,.97])s.cylinder(x,z,r+.038,.145,.38+h*p,p===.84?trim:'#9aaca2',20)
  s.cylinder(x,z,r+.13,1.03,h+.39,trim,20,.3)
  s.cylinder(x,z,.32,.51,h+1.4,oil,10)
  for(const k of [-.17,.17])s.block(x+k,z+r,.074,.075,.32,h,steel)
  for(let i=.47;i<h+.44;i+=.44)s.block(x,z+r+.015,.38,.058,i,.071,steel)
}
function gate(s:Solid,l:Parcel,tint:string){
  const d=l.d*.5-.41
  const x=l.w*.5-4.2
  s.block(x,d,6.7,.53,.09,1.57,snow)
  s.block(x,d,6.93,.59,1.6,.2,tint)
  if(l.org)s.sign(x,d+.286,6.43,.21,1.27,l.org.name,tint)
  for(const j of [-1,1])s.block(x+j*3.3,d,.78,.85,.05,1.66,cream)
  s.block(-l.w*.5+1.45,d-.62,2.4,2.2,.08,1.46,snow)
  s.block(-l.w*.5+1.45,d-.62,2.47,2.27,1.37,.73,glass)
  s.block(-l.w*.5+1.45,d-.62,2.87,2.67,2.1,.13,tint)
}
function pallets(s:Solid,x:number,z:number,n:number){
  s.pad(x+n/2,z,n+.1,1.08,.76)
  for(let i=0;i<n;i++){
    const xx=x+i*1.05
    s.block(xx,z,.93,.83,.05,.15,'#927350')
    const n=1+Math.floor(s.random()*4)
    s.block(xx,z,.89,.75,.22,n*.43,'#dfa762')
    for(let j=0;j<n;j++)s.block(xx,z,.93,.76,.24+j*.43,.06,'#f9d19a')
    s.block(xx+.06,z,.11,.785,.22,n*.43+.024,cream)
  }
}
export function buildSite(s:Solid,t:Table,l:Parcel){
  if(!l.org)return
  s.lot(l,()=>{
    const base=plantTint[t.theme]
    const trim=l.kind==='works'?t.theme==='film'?'#bd7245':base[0]:l.kind==='mill'?t.theme==='film'?'#5b9187':base[1]:l.kind==='local'?'#527c67':base[0]
    switch(l.kind){
      case 'works':
        factory(s,-2.6,-2,15.1,9.52,4.11,trim,1)
        office(s,7.45,-2,4.21,8.7,2,trim)
        for(let i=0;i<2;i++)silo(s,7.58+i*2.2,4.17,3.9,1,steel)
        pallets(s,-3.85,4.51,3);truck(s,-6.04,5.37,.03,'#d98439')
        break
      case 'mill':
        factory(s,4.4,-2,13.5,9.33,4.4,trim,2,2)
        if(t.theme==='film'){
          for(let d=0;d<2;d++)for(let i=0;i<3;i++)silo(s,-10.66+i*3.16,-5+d*3.52,6.7,1.42,'#669284')
          s.block(-2.43,-4.1,2.61,3.5,0,9,cream)
          s.block(-2.43,-4.1,2.84,3.72,8.22,1.35,trim)
          s.block(-6.95,-4.7,10,.56,8.56,.75,inst)
          s.block(-6.95,-4.7,10,.65,9.19,.08,snow)
        }else office(s,-7.8,-2.1,6.1,8.9,3,trim)
        truck(s,1.42,5.37,0,trim);truck(s,-7.85,4.83,.5*Math.PI,'#e4a544',true)
        pallets(s,8.7,4.27,3)
        break
      case 'local':
        factory(s,-3,-2,15.63,8.15,3.68,trim,2)
        office(s,8,-1.5,4.95,6.63,2,trim)
        pallets(s,2.13,3.43,3)
        truck(s,-3,4.35,-.18,t.theme==='film'?'#bb5d45':'#e1af56')
        s.block(8.14,-.6,.96,1.3,4.38,2.9,glass)
        break
      case 'provider':
        factory(s,-3.37,-3.25,19.42,13.32,4.93,trim,2,3)
        office(s,10.5,-3.36,5.82,9.21,3,trim)
        s.at(10.1,0,5.31,0,()=>{
          for(let i=0;i<3;i++)silo(s,1.29*i,-.2,2.48,.56,'#5b716e')
          pallets(s,-1.33,1.28,4)
        })
        truck(s,-3.63,6.56,.13,'#d5943a');truck(s,-9.61,6.2,.01,trim)
        if(t.active)truck(s,2.74,7.69,.09,'#cb6836',true)
        s.block(-3.4,3.56,9.58,.35,3.45,1.65,trim)
        s.sign(-3.4,3.76,9.3,3.53,1.39,l.org?.name??'',trim,'#f5eaca')
        break
      case 'park':
        office(s,-2.33,-2,12.31,6.95,4,'#396f72',true)
        office(s,6.44,-.9,4.1,7,2,'#5c9992')
        for(let j=0;j<2;j++)truck(s,-6.3+j*1.69,3.61,0,j?'#758f93':'#dcb779',true)
        break
      case 'proposal':
        // The external project has no local factory yet. Outline a study plot.
        for(let i=0;i<5;i++){
          const x=-8.35+i*4
          const z=-5.95,h=4.15
          for(const [p,y] of [[z,h],[z+5,h+1.61],[z+10,h]]){
            s.block(x,p,.225,.24,.07,y,'#a4a191')
            s.block(x,p,.43,.54,.07,.38,'#bbc3b8')
            if(i<4)s.block(x+2,p,4,.16,y+.04,.17,'#ded4b6')
          }
          s.beam([x,h+.15,z],[x,h+1.83,z+5],.24,'#ffdf96')
          s.beam([x,h+1.83,z+5],[x,h+.15,z+10],.24,'#f2be66')
        }
        for(let j=0;j<5;j++)s.block(-8.35+j*4,-.86,.12,10.2,.05,.1,'#f9f2d1')
        s.block(8.74,4.86,2.94,1.34,.09,1.31,'#cc9652')
        s.block(8.74,4.86,3,1.45,1.38,.09,cream)
        for(let i=0;i<7;i++)s.block(7.58+i*.36,5.55,.13,.14,.15,1.16,'#9e6c35')
        break
    }
    gate(s,l,l.kind==='proposal'?'#976536':trim)
  })
}
