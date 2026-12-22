import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { WorkOrder } from './art.ts'
import { canvasSurface, paintFilm } from './art.ts'
import { contactMap, faceMap, finishes, paperEnd, registration, stamp } from './materials.ts'

type Mat=T.Material
type Axis='x'|'y'|'z'
const tau=Math.PI*2
function align(m:T.Object3D,axis:Axis){
  if(axis==='x')m.rotation.z=-Math.PI/2
  if(axis==='z')m.rotation.x=Math.PI/2
  return m
}
export function createPress(name:string,jobs:WorkOrder[],initialHours=0){
  const root=new T.Group()
  const staticParts=new T.Group()
  root.add(staticParts)
  const M=finishes()
  const rotating:{o:T.Object3D,rad:number,sign:number}[]=[]
  const place=(g:T.BufferGeometry,mat:Mat,x:number,y:number,z:number,parent:T.Object3D=staticParts)=>{
    const part=new T.Mesh(g,mat)
    part.position.set(x,y,z);part.castShadow=true;part.receiveShadow=true
    parent.add(part);return part
  }
  const box=(mat:Mat,x:number,y:number,z:number,w:number,h:number,d:number,r=0,parent:T.Object3D=staticParts)=>{
    return place(r>0?new RoundedBoxGeometry(w,h,d,r>.07?3:2,r):new T.BoxGeometry(w,h,d),mat,x,y,z,parent)
  }
  const cyl=(mat:Mat,x:number,y:number,z:number,r:number,len:number,axis:Axis='x',segments=48,parent:T.Object3D=staticParts)=>{
    const part=place(new T.CylinderGeometry(r,r,len,segments),mat,x,y,z,parent)
    align(part,axis);return part
  }
  const ring=(mat:Mat,x:number,y:number,z:number,r:number,wire:number,axis:Axis='x',parent:T.Object3D=staticParts)=>{
    const torus=place(new T.TorusGeometry(r,wire,8,52),mat,x,y,z,parent)
    if(axis==='x')torus.rotation.y=Math.PI/2
    if(axis==='y')torus.rotation.x=Math.PI/2
    return torus
  }
  const sign=(mat:Mat,x:number,y:number,z:number,w:number,h:number,ax:Axis='z',parent:T.Object3D=staticParts)=>{
    const face=place(new T.PlaneGeometry(w,h),mat,x,y,z,parent)
    if(ax==='x')face.rotation.y=Math.PI/2
    if(ax==='y')face.rotation.x=-Math.PI/2
    face.castShadow=false;return face
  }
  function screw(x:number,y:number,z:number,axis:Axis,r=.04){
    cyl(M.darkSteel,x,y,z,r*1.12,.019,axis,18)
    const a=axis==='x'?.013:0,b=axis==='y'?.013:0,c=axis==='z'?.013:0
    cyl(M.chrome,x+a,y+b,z+c,r,.021,axis,20)
    cyl(M.charcoal,x+2*a,y+2*b,z+2*c,r*.54,.009,axis,6)
  }
  const label=(map:T.Texture)=>new T.MeshStandardMaterial({map,transparent:true,metalness:.13,roughness:.55})
  const shadowTex=contactMap()
  const ao=(x:number,y:number,z:number,w:number,d:number,opacity=.78)=>{
    const m=new T.MeshBasicMaterial({map:shadowTex,transparent:true,opacity,depthWrite:false,toneMapped:false})
    const plane=sign(m,x,y,z,w,d,'y',root)
    plane.receiveShadow=false;plane.renderOrder=1
    return plane
  }
  const housing=(side:number)=>{
    const X=(x:number)=>side*x
    const right=side===1
    // Two-piece enamel shell with a recessed ventilation plate.
    box(M.shadow,X(3.07),1.76,-.27,.93,2.65,3.64,.14)
    box(M.jade,X(3.08),1.83,-.31,.98,2.57,3.55,.13)
    box(M.ivory,X(3.065),3.04,-.21,1, .64,3.64,.17)
    box(M.ivory,X(3.07),1.79,1.125,1.01,2.53,1.16,.145)
    box(M.rim,X(3.07),2.64,1.33,1.03,1.19,.83,.135)
    box(M.deep,X(3.06),1.3,1.64,.85,1.37,.19,.067)
    box(M.jade,X(3.06),1.34,1.74,.70,1.09,.044,.04)
    const x=X(3.567)
    box(M.shadow,x,1.72,-.73,.026,1.84,2.33,.01)
    box(M.deep,X(3.594),1.72,-.73,.04,1.79,2.24,.018)
    for(let i=0;i<10;i++){
      const ty=.99+i*.116
      box(M.shadow,X(3.62),ty,-1.02,.022,.05,1.15,.009)
      box(M.jade,X(3.632),ty+.022,-1.02,.021,.022,1.16,.009)
    }
    if(right){
      for(const y of [.925,2.50])for(const z of [-1.74,.23])screw(3.63,y,z,'x',.043)
      box(M.brass,3.635,1.73,.086,.055,.42,.064,.022)
      const plate=faceMap(432,112,(c,w,h)=>{
        c.fillStyle='#e4e3ce';c.fillRect(0,0,w,h)
        c.fillStyle='#263e36';c.font='700 38px sans-serif';c.fillText('MZ   03',18,48)
        c.font='26px sans-serif';c.fillText('SAMPLE   /   03',18,88)
        for(let i=0;i<33;i++)c.fillRect(249+i*4.8,21,1+Math.floor(Math.sin(i+6)**2*3),72)
      })
      sign(label(plate),3.632,2.325,-1.17,.84,.21,'x')
    }
    // Faceplate, indicators, bearing seats and knurled clamps.
    for(const y of [.89,1.79])for(const d of [-.238,.238])screw(X(3.06+d),y,1.773,'z',.032)
    for(let i=0;i<6;i++)box(M.deep,X(3.06),1.14+i*.084,1.77,.4,.032,.016,.006)
    for(const dz of [-1.74,.56])screw(X(3.01),3.363,dz,'y',.055)
    cyl(M.shadow,X(3.59),2.55,1.17,.265,.079,'x')
    cyl(M.gold,X(3.625),2.55,1.17,.225,.11,'x')
    cyl(M.darkSteel,X(3.69),2.55,1.17,.13,.044,'x',8)
    cyl(M.chrome,X(3.72),2.55,1.17,.09,.045)
    if(right)screw(3.74,2.55,1.17,'x')
    const border=X(2.57)
    box(M.deep,border,1.67,.55,.13,2.34,2.11,.04)
    for(const [y,z] of [[2.34,.92],[2.72,.49],[2.01,.5],[1.22,1.41]]){
      cyl(M.darkSteel,X(2.53),y,z,.235,.16)
      cyl(M.chrome,X(2.44),y,z,.184,.12)
      cyl(M.copper,X(2.37),y,z,.157,.037)
    }
    for(const z of [-1.72,1.21]){
      cyl(M.charcoal,X(3.0),.14,z,.25,.22,'y')
      cyl(M.steel,X(3.0),.235,z,.241,.075,'y')
      ao(X(3.0),.006,z,1.65,1.33,.78)
    }
  }
  // Bed, drainage grooves and lower cabinet.
  ao(0,.002,.1,11,8,.48)
  ao(.19,.008,.28,9.8,6.9,.46)
  box(M.deep,0,.395,-.22,7.15,.36,3.97,.15)
  box(M.shadow,0,.565,-.21,7.0,.135,3.81,.06)
  box(M.steel,0,.635,-.2,6.89,.092,3.61,.03)
  box(M.jade,0,1.41,-.91,5.82,1.71,1.91,.13)
  box(M.rubber,0,1.07,.73,5.39,.68,2.12,.05)
  for(let i=0;i<11;i++)box(M.darkSteel,0,1.446,.17+i*.151,5.15,.04,.04,.008)
  for(const t of [-1,1])housing(t)
  // Upper winding arbor and thick, unprinted source roll.
  const endPaper=new T.MeshStandardMaterial({map:paperEnd(),roughness:.59,metalness:0})
  cyl(M.gold,0,3.29,-1.02,.165,6.05)
  cyl(M.paper,0,3.29,-1.02,.788,4.47,'x',80)
  for(const t of [-1,1]){
    const x=t*2.243
    const disc=place(new T.CircleGeometry(.788,80),endPaper,x,3.29,-1.02)
    disc.rotation.y=t*Math.PI/2
    ring(M.rim,x,3.29,-1.02,.778,.009)
    cyl(M.tube,t*2.271,3.29,-1.02,.245,.069)
    ring(M.pale,t*2.309,3.29,-1.02,.224,.021)
    cyl(M.darkSteel,t*2.332,3.29,-1.02,.174,.09)
    cyl(M.chrome,t*2.46,3.29,-1.02,.155,.21)
    box(M.jade,t*2.6,3.3,-1.05,.186,.85,.58,.08)
    cyl(M.jade,t*2.61,3.50,-1.05,.273,.218)
    cyl(M.darkSteel,t*2.81,3.29,-1.02,.213,.272)
    cyl(M.brass,t*2.954,3.29,-1.02,.169,.063)
    ring(M.chrome,t*2.98,3.29,-1.02,.109,.015)
  }
  // Unprinted material under tension along the back section.
  const blank=sign(M.paper,0,3.27,-.30,4.42,1.23,'y')
  blank.rotation.x=-Math.PI*.5-.28
  cyl(M.steel,0,3.187,-.09,.175,5.41)
  cyl(M.rubber,0,2.72,.49,.244,5.14)
  cyl(M.chrome,0,1.99,.50,.37,5.20)
  cyl(M.chrome,0,1.22,1.41,.19,5.05)
  cyl(M.rubber,0,2.34,.92,.352,5.14)
  // Amber proofing head with bearing rings.
  cyl(M.gold,0,2.832,.93,.149,5.06,'x',64)
  for(const t of [-1,1]){
    for(const [i,m] of [M.chrome,M.rubber,M.brass,M.steel].entries())cyl(m,t*(2.24+i*.075),2.835,.93,.168,.066)
    cyl(M.brass,t*2.36,2.34,.92,.355,.126)
    cyl(M.steel,t*2.46,2.34,.92,.361,.102)
  }
  // Top crosshead, registration ruler and cover badge.
  box(M.shadow,0,3.13,.64,5.87,.35,.62,.06)
  box(M.rim,0,3.294,.819,5.8,.415,.6,.09)
  sign(label(stamp(name)),0,3.282,1.124,2.31,.303)
  box(M.deep,0,3.055,1.02,5.07,.055,.21,.02)
  for(const t of [-1,1]){
    for(let i=0;i<6;i++)box(M.trim,t*(1.62+i*.11),3.293,1.12,.035,.117,.014,.007)
    box(M.jade,t*2.548,3.213,.801,.27,.60,.81,.065)
    screw(t*2.546,3.24,1.21,'z',.063)
  }
  const rule=sign(label(registration()),0,3.485,.916,4.77,.21,'y')
  rule.position.y=3.508
  // Remote strip-fed work display. The values change with real selections.
  const screen=faceMap(368,215,()=>{})
  const panel=new T.Group()
  panel.position.set(3.071,2.776,1.75);panel.rotation.x=-.24
  staticParts.add(panel)
  box(M.shadow,0,0,0,.838,.794,.21,.081,panel)
  box(M.charcoal,0,.105,.105,.741,.454,.026,.012,panel)
  sign(new T.MeshBasicMaterial({map:screen,toneMapped:false}),0,.11,.124,.687,.396,'z',panel)
  for(let i=0;i<3;i++){
    const x=(i-1)*.223
    cyl(M.darkSteel,x,-.198,.115,.084,.058,'z',36,panel)
    cyl([M.jade,M.light,M.orange][i],x,-.198,.151,.061,.042,'z',36,panel)
  }
  box(M.deep,-3.07,2.66,1.759,.68,.66,.11,.054)
  cyl(M.rubber,-3.07,2.686,1.865,.22,.19,'z')
  cyl(M.brass,-3.07,2.686,1.95,.202,.11,'z')
  cyl(M.gold,-3.07,2.686,2.013,.175,.026,'z')
  box(M.ivory,-3.07,2.789,2.033,.03,.094,.014,.004)
  for(let i=0;i<10;i++){
    const alpha=-2.2+i*.49
    const pt=box(M.chrome,-3.07+.271*Math.sin(alpha),2.686+.271*Math.cos(alpha),1.82,.018,.051,.011,.003)
    pt.rotation.z=-alpha
  }
  // A machine-foot lamp and exit gantry.
  for(const t of [-1,1]){
    const x=t*2.604
    box(M.shadow,x,.235,2.025,.48,.22,2.45,.091)
    box(M.ivory,x,.401,2.085,.47,.233,2.46,.081)
    box(M.jade,x,.76,2.65,.32,1.008,1.18,.14)
    box(M.deep,x,.755,2.66,.34,.894,.96,.086)
    cyl(M.steel,x,.77,2.68,.345,.468)
    cyl(M.brass,t*2.86,.77,2.68,.278,.138)
    cyl(M.chrome,t*2.968,.77,2.68,.148,.103,'x',8)
    cyl(M.rubber,t*3.027,.77,2.68,.108,.053)
    ring(M.darkSteel,t*2.847,.77,2.68,.352,.021)
    for(let i=0;i<5;i++){
      const q=tau/5*i
      if(t>0)screw(2.851,.77+Math.sin(q)*.323,2.68+Math.cos(q)*.323,'x',.029)
    }
    cyl(M.rubber,x,.079,2.9,.176,.122,'y',24)
    ao(x,.007,2.68,2.9,1.995,.81)
    box(M.steel,x,.96,1.687,.245,.155,1.307,.061)
    box(M.chrome,x,1.039,1.681,.11,.061,1.29,.03)
    box(M.brass,x,1.037,1.94,.22,.095,.238,.042)
    box(M.rim,x,1.139,2.838,.29,.21,.46,.053)
    box(M.light,x,1.268,2.884,.139,.047,.171,.02)
    // Small cut-off control bezels and mounting heads.
    screw(x,.436,3.31,'z',.043)
    for(let i=0;i<2;i++)screw(x+.158*(i?1:-1),.539,1.826,'y',.036)
  }
  ao(0,.004,2.905,7,2.18,.36)
  cyl(M.chrome,0,.77,2.68,.126,5.9)
  cyl(M.pale,0,.77,2.68,.665,4.486,'x',72)
  for(const t of [-1,1]){
    const disc=place(new T.CircleGeometry(.67,72),endPaper,t*2.255,.77,2.68)
    disc.rotation.y=t*Math.PI/2
    ring(M.pale,t*2.255,.77,2.68,.66,.0085)
    cyl(M.copper,t*2.307,.77,2.68,.204,.117)
    ring(M.brass,t*2.367,.77,2.68,.192,.02)
    cyl(M.steel,t*2.395,.77,2.68,.13,.14)
  }
  // The printable web follows the common external tangent of two cylinders.
  // Physical strip length is the V coordinate, so the repeat never stretches.
  const up={y:2.34,z:.92,r:.37},down={y:.77,z:2.68,r:.681}
  const dy=up.y-down.y,dz=down.z-up.z
  const tangent=Math.atan2(dy,dz)-Math.asin((down.r-up.r)/Math.hypot(dy,dz))
  const track:Array<[number,number,number]>=[]
  let distance=0
  function point(y:number,z:number){
    const p=track.at(-1)
    if(p)distance+=Math.hypot(y-p[0],z-p[1])
    track.push([y,z,distance])
  }
  function wrap(c:typeof up,a:number,b:number,steps:number){
    for(let i=0;i<=steps;i++){
      const t=a+(b-a)*i/steps
      point(c.y+c.r*Math.cos(t),c.z+c.r*Math.sin(t))
    }
  }
  wrap(up,-.81,tangent,36)
  const start=distance
  wrap(down,tangent,5.72,92)
  const pitch=Math.hypot(dy,dz*.825)*.986
  const positions:number[]=[],indices:number[]=[],uv:number[]=[]
  const seg=14
  for(const [i,[y,z,arc]] of track.entries()){
    for(let k=0;k<=seg;k++){
      const u=k/seg
      positions.push((u-.5)*4.512,y,z)
      uv.push(u,1-(arc-start)/pitch-.032)
      if(i&&k<seg){
        const j=(i-1)*(seg+1)+k
        indices.push(j,j+seg+1,j+1,j+1,j+seg+1,j+seg+2)
      }
    }
  }
  const web=new T.BufferGeometry()
  web.setAttribute('position',new T.Float32BufferAttribute(positions,3));web.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  web.setIndex(indices);web.computeVertexNormals()
  const print=canvasSurface(1536,704)
  const tex=new T.CanvasTexture(print);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;tex.wrapT=T.RepeatWrapping
  const film=new T.MeshStandardMaterial({map:tex,roughness:.63,metalness:0,side:T.DoubleSide,color:0xe7e7e7})
  const sheet=place(web,film,0,0,0,root)
  sheet.castShadow=false
  sheet.layers.enable(1)
  const tracker=new T.Group()
  root.add(tracker)
  box(M.gold,0,0,0,.115,.132,.044,.012,tracker)
  box(M.charcoal,0,0,.023,.05,.069,.029,.013,tracker)
  tracker.position.set(-2.16,2.996,1.178)
  for(const t of [-1,1]){
    for(const drum of [up,down]){
      const hub=new T.Group();root.add(hub)
      const r=drum.r,x=t*(drum===up?2.455:2.26)
      hub.position.set(x,drum.y,drum.z)
      for(let i=0;i<8;i++){
        const beta=tau*i/8
        cyl(M.darkSteel,0,Math.cos(beta)*r*.81,Math.sin(beta)*r*.81,.023,.029,'x',12,hub)
      }
      rotating.push({o:hub,rad:r,sign:1})
    }
  }
  const panelCtx=(screen.image as HTMLCanvasElement).getContext('2d')!
  function setOrders(work:WorkOrder[],focus:number,hours:number){
    paintFilm(print.getContext('2d')!,work,focus)
    tex.needsUpdate=true
    panelCtx.fillStyle='#0a201f';panelCtx.fillRect(0,0,368,215)
    for(let i=0;i<12;i++)for(let j=0;j<6;j++){
      panelCtx.fillStyle='#26423d';panelCtx.fillRect(14+i*29,16+j*32,1.8,1.8)
    }
    const live=work.filter(w=>w.active).length
    panelCtx.font='600 34px "Noto Sans SC Variable",sans-serif';panelCtx.fillStyle='#b8dbc5'
    panelCtx.fillText('排单     /     机时',16,49)
    panelCtx.font='650 79px Consolas,monospace';panelCtx.fillStyle='#b6ffb9'
    panelCtx.fillText(String(live).padStart(2,'0'),20,140)
    panelCtx.fillStyle='#ffc47d';panelCtx.fillText(String(hours).padStart(2,'0').slice(0,3)+'h',167,140)
    for(let j=0;j<16;j++){panelCtx.fillStyle=j<live*4?'#65dda3':'#28493c';panelCtx.fillRect(18+j*21,166,16,23)}
    screen.needsUpdate=true
  }
  setOrders(jobs,-1,initialHours)
  function travel(meters:number){
    tex.offset.y=meters/pitch
    for(const drum of rotating)drum.o.rotation.x=drum.sign*meters/drum.rad
    tracker.position.x=-2.16*Math.cos(tau*meters/pitch)
    M.light.emissiveIntensity=.55+.36*Math.sin(meters*19)
  }
  // Merge the hundreds of fixed machine parts by enamel / metal finish.
  staticParts.updateMatrixWorld()
  const groups=new Map<T.Material,T.BufferGeometry[]>()
  staticParts.traverse(part=>{
    if(!(part instanceof T.Mesh))return
    const geo=(part.geometry.index?part.geometry.toNonIndexed():part.geometry) as T.BufferGeometry
    geo.applyMatrix4(part.matrixWorld)
    const group=groups.get(part.material)??[]
    group.push(geo);groups.set(part.material,group)
  })
  const batching=new T.Group()
  for(const [material,group] of groups){
    const merged=mergeGeometries(group,false)
    if(!merged)continue
    const part=new T.Mesh(merged,material)
    part.castShadow=!material.transparent;part.receiveShadow=true
    batching.add(part)
    for(const g of group)g.dispose()
  }
  staticParts.traverse(p=>{if(p instanceof T.Mesh)p.geometry.dispose()})
  root.remove(staticParts);root.add(batching)
  // Project the same coordinates used by the mesh, including the two
  // rollers' tangent. The picker and its label then follow any camera angle.
  const top=track[36],bottom=track[37]
  function anchor(u:number,at=.23){
    return new T.Vector3((u-.5)*4.512,top[0]+(bottom[0]-top[0])*at,top[1]+(bottom[1]-top[1])*at)
  }
  return {root,setOrders,travel,pitch,sheet,anchor,cover:batching}
}
