import * as T from 'three'
const clamp=(a:number)=>Math.max(0,Math.min(1,a))
const bell=(a:number)=>Math.exp(-a*a)
const blend=(a:number,b:number,x:number)=>{const r=clamp((x-a)/(b-a));return r*r*(3-2*r)}
const {sin,cos,PI,min,abs,pow}=Math

/**
 * A continuous two-ply stand-up bag. The reverse and the face are heat-sealed
 * along the same profile. The center of the base folds inward to form a gusset.
 * UV distance near the seam is lengthened where film bends around the product.
 */
export function shell(style:number){
  const nx=106,ny=164
  const pos:number[]=[],uv:number[]=[],idx:number[]=[]
  const sx=1+(style===0?.025:style===1?-.018:0)
  const width=1.86*sx
  const height=2.74
  const row=nx+1,layer=(ny+1)*row
  const geometry=new T.BufferGeometry()
  function face(side:1|-1){
    const base=side===1?0:layer
    for(let j=0;j<=ny;j++){
      const t=j/ny
      // Denser rows at the mouth and in the lower fold.
      const v=.63*t+.37*(1-cos(PI*t))*.5
      const heat=blend(.079,.18,v)*blend(1,.9,v)
      const zip=.008*bell((v-.098)*302)-.009*bell((v-.112)*260)+.008*bell((v-.105)*312)
      const tear=.022*clamp(1-abs(v-.078)*139)
      const waist=.022*sin(5.48*v)-.004*cos(13*v)+.010*bell((v-.14)/.053)
      for(let i=0;i<=nx;i++){
        const a=i/nx
        const u=.61*a+.39*(1-cos(PI*a))*.5
        const xhalf=2*u-1,near=min(u,1-u),q=u-.5
        const sideBias=v*32+(u>.5?.6:1.16)
        const edge=.005*sin(sideBias)+.0025*cos(v*48)
        const round=blend(.967,1,abs(xhalf))*.013
        const center=blend(.018,.21,near)
        const v0=blend(.12,.245,v)*blend(1,.93,v)
        const rib=blend(.036,.080,near)
        const wave=pow(Math.max(0,sin(u*PI)),.41)
        const sideSeal=blend(.012,.054,near)
        const xy=width*q*(1-waist*1.7-edge-2*tear+(.008+.005*v0)*cos(v*9))
        const baseY=.028*pow(abs(xhalf),3.3)+.004*cos(7*u)
        const lips=(i%2?.0021:-.0014)+.00067*sin(u*52)+.005*q*q
        const y=height*(.50-v-(round+lips)*blend(.07,0,v)+round*blend(.95,1,v)+baseY*blend(.43,1,v))
        const middle=.151*wave*sideSeal*v0*(.84+.21*v+.075*sin(v*4.7))
        const dimple=.021*sin(PI*blend(.040,.18,near))*blend(.68,.931,v)*heat
        const creases=(
          .0017*sin(146*u+18*v)+.0013*sin(89*u-23*v)+.00098*cos(209*u-37*v+side)
        )*(1-.93*center)*v0
        const pleat=.009*bell((v-.097-near*.65)*87)*Math.exp(-13*near)
                   -.0045*bell((v-.147-near*.44)*119)*Math.exp(-8*near)
        const ridge=.019*bell((v-.954+near*.62)*64)*Math.exp(-8*near)
                   -.007*bell((v-.899+near*.39)*93)*Math.exp(-10*near)
        const wrinkle=.0016*sin(33*u+7*v+cos(v*18)+side)+.0023*cos(18*u+23*v+.3*side)
        const fold=blend(.864,.982,v)
        const bottom=.079*wave*fold*sideSeal*(style===0?.78:1)
        const notch=sideSeal*blend(.958,1,v)*wave
        const pressure=.006*bell((v-.065)*194)+zip*(.6+.4*rib)
        const relief=middle*(1-.33*fold)+bottom+dimple+creases+pleat+ridge+wrinkle*rib*heat+pressure
        const z=width*(.0016+Math.max(0,relief)+.0038*(1-wave)*heat+.002*notch)
        const shared=width*(.009*xhalf*sin(v*7)+.007*sin(u*5)*cos(v*5)+.0013*sin(77*u)*heat)
        pos.push(xy,y,side*z+shared)
        const su=clamp(u+.019*sin(2*PI*u)*v0)
        const sv=clamp(v-.011*sin(v*2*PI)*center+.011*(1-rib)*(v-.5))
        uv.push(side===1?su:1-su,1-sv)
        const k=base+j*row+i
        if(j<ny&&i<nx){
          if(side===1)idx.push(k,k+row,k+1,k+1,k+row,k+row+1)
          else idx.push(k,k+1,k+row,k+row,k+1,k+1+row)
        }
      }
    }
  }
  face(1)
  geometry.addGroup(0,idx.length,0)
  face(-1)
  geometry.addGroup(idx.length/2,idx.length/2,1)
  const sideStart=idx.length
  // Each side shares the exact boundary with the film, with separate vertices
  // to keep the junction crisp. Heat seal enclosed along the whole outline.
  function join(first:number,n:number,step:number,depth=false){
    for(let k=0;k<=n;k++){
      const a=first+k*step,b=a+layer
      const i=pos.length/3,j=i+1
      const x=pos[a*3],y=pos[a*3+1],z1=pos[a*3+2],z2=pos[b*3+2]
      if(depth){
        const inset=.112*pow(sin(k*PI/n),.9)
        pos.push(x,y,z1,x,y+inset,(z1+z2)*.5,x,y,z2)
        uv.push(k/n,1,k/n,.5,k/n,0)
        if(k)idx.push(i-3,i,j,j,j-3,i-3,j-3,j,i+2,i+2,i-1,j-3)
      }else{
        pos.push(x,y,z1,x,y,z2)
        uv.push(k/n,1,k/n,0)
        if(k)idx.push(i-2,i,j,j,j-2,i-2)
      }
    }
  }
  join(0,nx,1)
  join(nx,ny,row)
  join(nx+ny*row,nx,-1,true)
  join(ny*row,ny,-row)
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(idx)
  geometry.addGroup(sideStart,idx.length-sideStart,2)
  geometry.computeVertexNormals()
  return geometry
}
