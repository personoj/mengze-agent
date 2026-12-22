import type {ReactNode} from 'react'

type Tone=[string,string,string]
export const enamel:Tone=['#eff6e8','#ceded4','#8baa9d']
export const paper:Tone=['#fffbed','#eae3cd','#bda98e']
export const green:Tone=['#4a9b8b','#257a6b','#0d4e46']
export const blue:Tone=['#6b9faa','#447986','#244f58']
export const steel:Tone=['#cddbd8','#99b5ae','#53706f']
export const brass:Tone=['#ffe3a0','#d2a057','#946137']
export const amber:Tone=['#fbd375','#e89e43','#ac5626']
export const graphite:Tone=['#567371','#324d4e','#193b3f']
export const paint=(key:string)=>'url(#'+key+')'
export const seq=(n:number)=>Array.from({length:n},(_,i)=>i)
const skew=.389
export const xyz=(x:number,y:number,h:number)=>`translate(${x-y} ${skew*(x+y)-h})`
const proj=(x:number,y:number,z:number)=>[x-y,skew*(x+y)-z]
export function Rule({p,q,w=1,c='#f3f8e7',dash,opacity=1}:{p:[number,number,number],q:[number,number,number],w?:number,c?:string,dash?:string,opacity?:number}){
  return <path d={'M'+proj(...p)+' L'+proj(...q)} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeDasharray={dash} opacity={opacity}/>
}
export function Panel({x=0,y=0,z=0,side=false,children}:{x?:number,y?:number,z?:number,side?:boolean,children:ReactNode}){
  return <g transform={xyz(x,y,z)+' matrix(1 '+(side?-skew:skew)+' 0 1 0 0)'}>{children}</g>
}
export function Block({x,y,z,w,d,h,tone=steel,alpha=1}:{x:number,y:number,z:number,w:number,d:number,h:number,tone?:Tone,alpha?:number}){
  const a=proj(x,y,z+h),b=proj(x+w,y,z+h),c=proj(x+w,y+d,z+h),e=proj(x,y+d,z+h)
  return <g strokeLinejoin="round" strokeWidth=".64" stroke="#133d3928" opacity={alpha}>
    <path d={`M${b}L${c}v${h}L${proj(x+w,y,z)}Z`} fill={tone[2]}/>
    <path d={`M${e}L${c}v${h}L${proj(x,y+d,z)}Z`} fill={tone[1]}/>
    <path d={`M${a}L${b}L${c}L${e}Z`} fill={tone[0]}/>
    <path d={`M${e}L${c}L${b}`} fill="none" stroke="#fffee7" strokeOpacity=".68" strokeWidth=".87"/>
    <path d={`M${c}v${h}`} stroke="#fbfbee" strokeOpacity=".37"/>
  </g>
}
export function Post({x,y,z,h,r=3,id,ink}:{x:number,y:number,z:number,h:number,r?:number,id:string,ink?:string}){
  return <g transform={xyz(x,y,z+h)}>
    <ellipse cy={h} rx={r} ry={r*.41} fill="#162c36" opacity=".57"/>
    <path d={`M${-r} 0 H${r}V${h} a${r} ${r*.41} 0 0 1 ${-r*2} 0Z`} fill={ink||paint(id+'piston')} stroke="#17372f77" strokeWidth=".51"/>
    <ellipse rx={r} ry={r*.41} fill={ink||'#dfefe9'} stroke="#f7faf0" strokeWidth=".64"/>
  </g>
}
export function Roller({x,y,z,r,d,id,style='roller',end=false}:{x:number,y:number,z:number,r:number,d:number,id:string,style?:string,end?:boolean}){
  return <g transform={xyz(x,y+d,z)+' matrix(1 -'+skew+' 0 1 0 0)'}>
    <ellipse cx={d} rx={r*.8} ry={r} fill={'url(#'+id+style+')'} stroke="#2d594d" strokeWidth=".45"/>
    <rect x={0} y={-r} width={d} height={r*2} fill={paint(id+style)}/>
    <path d={`M0 ${-r*.8}h${d}`} stroke="#fff" strokeWidth=".84" strokeOpacity=".65"/>
    <path d={`M0 ${r*.72}h${d}`} stroke="#173e3525" strokeWidth=".8"/>
    <g transform={`matrix(.77 .7 0 1 0 0)`}>
      <circle r={r} stroke="#375b57" strokeWidth=".62" fill={paint(id+'alum')}/>
      {end&&<>
        <circle r={r*.82} fill="none" stroke="#517067" strokeWidth=".72"/>
        <circle r={r*.61} fill="none" stroke="#eef7ec" strokeWidth="1.1"/>
        <circle r={r*.46} fill={paint(id+'piston')} stroke="#725e3f" strokeWidth=".9"/>
        <circle r={r*.31} fill="#224341" stroke="#dbe6dc" strokeWidth=".64"/>
        <path d={`M${-r*.11} ${r*.21}h${r*.24}`} stroke="#bbbd92" strokeWidth=".65"/>
      </>}
    </g>
  </g>
}
export function MillLight({x,y,z,on,id}:{x:number,y:number,z:number,on:boolean,id:string}){
  return <g>
    <Post x={x} y={y} z={z} h={4} r={5} id={id}/>
    <Post x={x} y={y} z={z+4} h={8} r={1.5} id={id}/>
    <Post x={x} y={y} z={z+12} h={3} r={3.8} id={id} ink="#2b4645"/>
    <g transform={xyz(x,y,z+22)}>
      <rect x="-3.6" width="7.2" height="9" rx="2.4" fill={on?'#64e186':'#e7a251'} stroke="#154934" strokeWidth=".5"/>
      <path d="M-2 1v5" stroke="#fff" strokeWidth="1.24" opacity=".86"/>
      <ellipse cy=".5" rx="3.45" ry="1.3" fill="#264d44"/>
      <circle className={on?'status-orb':''} cy="4" r="10" fill={on?'#94fda7':'#ffcf7d'} opacity=".24"/>
    </g>
  </g>
}
export function MillDefs({id}:{id:string}){
  const gradients:Record<string,string[]>={
    piston:['#24403f','#8ba7a3','#f8fdf3','#a8bcb7','#5c7779','#345459','#8faeaa'],
    alum:['#dce6dc','#fffef4','#b5c7c3','#98afad','#376064','#dce4de','#7d938a'],
    roller:['#193b38','#f7f9ee','#c1d6d1','#a1b7b4','#557171','#385955','#99a9a0'],
    pond:['#185749','#46a085','#91cfad','#3e9883','#22796a','#0c493e','#2e6252'],
    cyan:['#255763','#5498a2','#96cad5','#538da1','#357d8e','#184657','#477881'],
    gold:['#926230','#ecc885','#fff5cb','#bd883e','#946036','#ffe59c','#d99b53'],
    rim:['#896243','#fff5d1','#f1c574','#814e27','#c38740','#fff1be','#c89751'],
  }
  return <defs>
    {Object.entries(gradients).map(([key,colors])=><linearGradient key={key} id={id+key} x1="0" y1="0" x2={key==='piston'?1:key==='alum'||key==='rim'?.72:0} y2={key==='piston'?0:1}>
      {colors.map((color,i)=><stop key={i} offset={i/(colors.length-1)} stopColor={color}/>)}
    </linearGradient>)}
    <radialGradient id={id+'shadow'} cx=".5" cy=".5" r=".5"><stop stopColor="#0b2c26" stopOpacity=".48"/><stop offset=".7" stopColor="#214737" stopOpacity=".22"/><stop offset="1" stopColor="#18362d" stopOpacity="0"/></radialGradient>
  </defs>
}
export function MillBase({id}:{id:string}){
  return <g>
    <ellipse cx="57" cy="79" rx="182" ry="63" fill={paint(id+'shadow')} opacity=".42"/>
    <Block x={0} y={0} z={-8} w={225} d={110} h={7.2} tone={steel}/>
    <Block x={0} y={0} z={-2.1} w={225} d={110} h={2.9} tone={enamel}/>
    <Rule p={[2,105,1]} q={[220,105,1]} c="#faf9ee" w={1.2}/>
    <Rule p={[221,4,1]} q={[221,105,1]} c="#fff" w={1}/>
    {seq(13).map(i=><Rule key={i} p={[9+i*17,5,1]} q={[9+i*17,104,1]} c="#afbfae" w={.44}/>)}
    {seq(6).map(i=><Rule key={i} p={[5,8+i*17,1]} q={[220,8+i*17,1]} c="#93aa9d" w={.37}/>)}
    <Rule p={[15,99,1.3]} q={[211,99,1.3]} c="#f9f4c4" w={2}/>
    <Rule p={[15,99.1,1.6]} q={[211,99.1,1.6]} c="#e9ad48" dash="5 3" w={1.8}/>
    {[10,212].map(x=>[9,99].map(y=><ellipse key={x+','+y} cx={x-y} cy={(x+y)*skew-1} rx={2.5} ry={1.1} fill="#75958a" stroke="#f0fbeb" strokeWidth=".8"/>))}
    <Panel x={168} y={110} z={-4}><rect y="-1" width="42" height="2.8" fill="#7b9994"/><path d="M4 .3h31" stroke="#fbfcf2" strokeDasharray="5 2 3 1 1 3"/></Panel>
  </g>
}
