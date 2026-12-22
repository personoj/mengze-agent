import { memo, useId } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { Industry } from '../../shared/types.ts'
import { stockShape } from './Stock.tsx'
import './garden.css'

type XYZ=[number,number,number?]
type Vec=[number,number]
type Colors=[string,string,string]
const project=([x,y,z=0]:XYZ):Vec=>[x-y,(x+y)*.48-z]
const coords=(p:XYZ)=>project(p).map(v=>Math.round(v*100)/100).join(',')
const xyz=(x:number,y:number,z=0)=>'translate('+coords([x,y,z])+')'
const noise=(n:number)=>{const k=Math.sin(n*133.71+17.37)*2171;return k-Math.floor(k)}
const count=(n:number)=>Array.from({length:n},(_,i)=>i)
const wall:Colors=['#f8f6e9','#edeada','#b0cbbe']
const edge:Colors=['#ffffff','#f2f0df','#b7cfc7']
const road:Colors=['#a4bcb3','#98aaa1','#87998c']
const gold:Colors=['#ffe290','#eba448','#b96826']
const dark:Colors=['#3b6b67','#245550','#1e4344']
function Face({points,fill,stroke='none',sw=.7,opacity=1}:{points:XYZ[],fill:string,stroke?:string,sw?:number|string,opacity?:number|string}){
  return <polygon points={points.map(coords).join(' ')} fill={fill} stroke={stroke} strokeWidth={sw} strokeLinejoin="round" opacity={opacity}/>
}
function Line({points,stroke,width=1,dash,opacity=1}:{points:XYZ[],stroke:string,width?:number|string,dash?:string,opacity?:number|string}){
  return <polyline points={points.map(coords).join(' ')} stroke={stroke} strokeWidth={width} strokeLinecap="round" fill="none" strokeDasharray={dash} opacity={opacity}/>
}
function Block({x,y,z=0,w,d,h,c,stroke='#2e554520',sw=.6}:{x:number,y:number,z?:number,w:number,d:number,h:number,c:Colors,stroke?:string,sw?:number}){
  const [a,b,f,g]:XYZ[]=[[x,y,z+h],[x+w,y,z+h],[x+w,y+d,z+h],[x,y+d,z+h]]
  return <>
    <Face points={[b,f,[x+w,y+d,z],[x+w,y,z]]} fill={c[2]} stroke={stroke} sw={sw}/>
    <Face points={[g,f,[x+w,y+d,z],[x,y+d,z]]} fill={c[1]} stroke={stroke} sw={sw}/>
    <Face points={[a,b,f,g]} fill={c[0]} stroke={stroke} sw={sw}/>
  </>
}
function Tile({x,y,z=.05,w,d,color}:{x:number,y:number,z?:number,w:number,d:number,color:string}){
  return <Face points={[[x,y,z],[x+w,y,z],[x+w,y+d,z],[x,y+d,z]]} fill={color}/>
}
function Windows({x,y,z,n,span,side=false,uid,lit=false}:{x:number,y:number,z:number,n:number,span:number,side?:boolean,uid:string,lit?:boolean}){
  const unit=span/n
  return <g transform={xyz(x,y,z)+(side?'matrix(-1 .48 0 1 0 0)':'matrix(1 .48 0 1 0 0)')}>
    <rect x="-1.5" y="-1.5" width={span+3} height="14" rx=".9" fill={side?'#94b4aa':'#dddccf'}/>
    {count(n).map(i=><g key={i} transform={'translate('+unit*i+' 0)'}>
      <rect width={unit-1.1} height="11" fill={'url(#'+uid+(lit&&i%3===0?'light':side?'glass2':'glass')+')'}/>
      <path d={`M0 1H${unit-1.1}M${unit*.5} 0V10.8`} fill="none" stroke="#f8f9ed" strokeWidth=".44" opacity=".95"/>
      <path d={`M0 9H${unit-1.1}`} stroke="#063d4166" strokeWidth="1"/>
    </g>)}
    <line x1="-1" x2={span} y1="12.8" y2="12.8" stroke="#f9f7ef" strokeWidth="1.25"/>
  </g>
}
function Roof({x,y,z,w,d,uid,side=1}:{x:number,y:number,z:number,w:number,d:number,uid:string,side?:number}){
  const pitch=16
  const xc=x+w/2,far=y+d
  const h=(v:number)=>z+pitch*(1-Math.abs(v-xc)*2/w)
  const surface=(v:number,depth:number):XYZ=>[v,depth,h(v)]
  return <g>
    <Face points={[[x,far,z],[xc,far,z+pitch],[x+w,far,z]]} fill="#f2f1e4" stroke="#acb7a0"/>
    {[0,1].map(slope=>{
      const start=x+slope*w/2, end=start+w/2
      return <g key={slope}>
        <Face points={[surface(start,y-2),surface(end,y-2),surface(end,far+2),surface(start,far+2)]} fill={'url(#'+uid+(slope===1?'roofB':'roofA')+')'} stroke="#1a5e5b" sw={1.2}/>
        {count(18).map(i=>{
          const v=start+(end-start)*(i+.5)/18
          return <Line key={i} points={[surface(v,y-1),surface(v,far+1.8)]} stroke={i%2?'#5fa6aa':'#174953'} opacity={i%2?.45:.35} width={i%2?.84:.52}/>
        })}
        {count(3).map(i=>{
          const u=start+(end-start)*.24, v=start+(end-start)*.78, yy=y+13+i*25+(side===1?0:3)
          return <g key={i}>
            <Face points={[surface(u,yy),surface(v,yy),surface(v,yy+5.5),surface(u,yy+5.5)]} fill={slope?'#a8d1cf':'#e0efe1'} stroke="#f1f8ec" sw=".85"/>
            <Line points={[surface(u,yy+6),surface(v,yy+6)]} stroke="#154a57" width="1" opacity=".68"/>
          </g>
        })}
        <Line points={[surface(start,far+2.3),surface(end,far+2.3)]} stroke="#124b51" width="3"/>
        <Line points={[surface(start,far+2.3),surface(end,far+2.3)]} stroke="#89b9ac" width="1"/>
      </g>
    })}
    <Line points={[surface(xc,y-1.8),surface(xc,far+2)]} stroke="#c4e1cc" width="2"/>
    <Line points={[surface(x+w,y-1.8),surface(x+w,far+2)]} stroke="#1f6364" width="2.7"/>
    <Line points={[surface(x+w,y-1.8),surface(x+w,far+2)]} stroke="#94c0b5" width=".88"/>
  </g>
}
function Dock({x,y,z=0,open=true,uid}:{x:number,y:number,z?:number,open?:boolean,uid:string}){
  return <g transform={xyz(x,y,z)+'matrix(1 .48 0 1 0 0)'}>
    <rect width="30" height="29" y="-29" x="-2" rx=".4" fill="#b4c1aa"/>
    <rect width="26" height="27" y="-27" fill={'url(#'+uid+'bay)'}/>
    {open?<g>
      <path d="M0-3L17 -12 L26-12V0H0Z" fill="#e8ca87" opacity=".5"/>
      {count(3).map(i=><rect key={i} x={i*6.8+3} y={i%2?-10:-7} width="6.3" height="6.7" fill={i%2?'#af7037':'#dfa456'}/>)}
      <rect x="1" y="-21" width="24" height="1.6" rx=".8" fill="#fff1ac"/>
    </g>:<rect width="26" height="27" y="-27" fill="#8ea89d"/>}
    {count(open?4:15).map(i=><line key={i} x1="0" x2="26" y1={-26.6+1.7*i} y2={-26.6+1.7*i} stroke={i%2?'#c0cbbe':'#698881'} strokeWidth="1.35"/>)}
    <path d="M-2 -29H28L23 -24H-7Z" fill="#508e84"/>
    <path d="M-7 -24H23V-22H-7Z" fill="#267263"/>
    <path d="M-2 -14V0 M28 -14V0" stroke="#cf953e" strokeWidth="1.9"/>
  </g>
}
function Plant({uid,working,variant}:{uid:string,working:boolean,variant:string}){
  const heights=variant==='freight'?[59,59]:variant==='metal'?[65,53]:[56,56]
  const x=39,y=32,depth=91,w=68
  return <g>
    <Face points={[[31,26],[180,26],[213,50],[213,139],[59,139],[30,119]]} fill="#466f6160"/>
    <Block x={x-3} y={y-3} w={2*w+6} d={depth+7} h={4} c={['#d7e0d6','#a3b7aa','#76978b']}/>
    {heights.map((h,i)=><g key={i}>
      <Block x={x+w*i} y={y} w={w} d={depth} h={h} c={wall}/>
      <Block x={x+w*i-.5} y={y-.5} w={w+1} d={depth+1} h={4.5} c={['#a7bfb1','#7d9d93','#679183']}/>
      <Roof x={x+w*i-1.4} y={y-1} z={h} w={w+2.8} d={depth+2} uid={uid} side={i}/>
      <Windows x={x+w*i+4.5} y={y+depth+.1} z={h-5} n={6} span={w-9} uid={uid} lit={working}/>
      <Dock x={x+w*i+17} y={y+depth+.4} uid={uid} open={!i||working}/>
      <Windows x={x+w*i+50} y={y+depth+.2} z={23} n={2} span={13} uid={uid}/>
      <Line points={[[x+w*i+1,y+depth+.4,2],[x+w*i+1,y+depth+.4,h-2]]} stroke="#a3b5a6" width={2}/>
      <Line points={[[x+w*i+2,y+depth+.4,2],[x+w*i+2,y+depth+.4,h-2]]} stroke="#fff" width={1.3}/>
    </g>)}
    <Windows x={x+2*w} y={y+4} z={heights[1]-6} n={9} span={depth-8} uid={uid} side lit={working}/>
    <Windows x={x+2*w} y={y+4} z={22} n={9} span={depth-8} uid={uid} side/>
    {count(5).map(i=><Line key={i} points={[[x+2*w+.1,y+4+i*20,3],[x+2*w+.1,y+4+i*20,heights[1]-2]]} stroke="#cbd8c9" width={1.7}/>)}
    <Line points={[[x+2*w,y+1,heights[1]-19],[x+2*w,y+depth,heights[1]-19]]} stroke="#46877e" width={2}/>
    <Line points={[[x,y+depth+1,heights[0]-18],[x+w,y+depth+1,heights[0]-18]]} stroke="#276e67" width={2}/>
    <Line points={[[x+w,y+depth+1,heights[1]-18],[x+2*w,y+depth+1,heights[1]-18]]} stroke="#276e67" width={2}/>
  </g>
}
function Office({x,y,uid}:{x:number,y:number,uid:string}){
  return <g transform={xyz(x,y)}>
    <Face points={[[0,30],[68,30],[70,-2],[29,-9],[-8,-9],[-8,23]]} fill="#163f3725"/>
    <Block x={0} y={0} w={47} d={30} h={36} c={edge}/>
    <Block x={-1.3} y={-1.3} z={36} w={49.6} d={32.6} h={2.7} c={wall}/>
    <Tile x={2} y={2} z={38.8} w={43} d={26} color="#aec7bb"/>
    <Block x={7} y={3} z={38.8} w={16} d={12} h={4} c={wall}/>
    {count(2).map(i=><g transform={xyz(11+i*7,9,43)} key={i}><ellipse rx="4.6" ry="2" fill="#617f78"/><ellipse rx="2" ry="1" fill="#d6e0ca"/></g>)}
    <Windows x={2} y={30.1} z={33} n={6} span={43} uid={uid}/>
    <Windows x={47} y={3} z={33} n={3} span={24} uid={uid} side/>
    <Windows x={47} y={3} z={15} n={3} span={24} uid={uid} side/>
    <Windows x={2} y={30.1} z={15} n={3} span={23} uid={uid}/>
    <g transform={xyz(29,30.1)+'matrix(1 .48 0 1 0 0)'}>
      <rect x="0" y="-16" width="13" height="16.5" fill="#416a65"/>
      <rect x=".7" y="-14" width="5" height="13" fill="#78aaa5"/><rect x="6.6" y="-14" width="5.5" height="13" fill="#78aaa5"/>
      <path d="M-1-16H15L11-12H-5Z" fill="#315c55"/>
    </g>
  </g>
}
function Tree({x,y,r,uid,tone=0}:{x:number,y:number,r:number,uid:string,tone?:number}){
  const base=xyz(x,y)
  return <g transform={base+' scale('+(r/12)+')'}>
    <ellipse cx="6" cy="0" rx="16" ry="5.2" fill="#15483c32"/>
    <path d="M0 0L-.6 -23M-1 -8L-7 -16M0-11L5-18" stroke="#806a3f" strokeWidth="2.5" fill="none"/>
    <ellipse cy="-22" rx="12" ry="14" fill={'url(#'+uid+'tree'+tone+')'}/>
    <circle cx="-6" cy="-19" r="7.3" fill={'url(#'+uid+'tree'+tone+')'}/>
    <circle cx="6" cy="-21" r="7" fill={'url(#'+uid+'tree'+tone+')'}/>
    <ellipse cx="-3" cy="-29" rx="7" ry="6.6" fill={'url(#'+uid+'tree'+tone+')'}/>
    {count(8).map(j=><ellipse key={j} cx={noise(j+.35)*16-10} cy={noise(j*3+.8)*16-31} rx={.45+noise(j)*1.6} ry={.7} fill="#fffbaf" opacity=".4"/>)}
  </g>
}
function Truck({x,y,shade=gold,delivery=false}:{x:number,y:number,shade?:Colors,delivery?:boolean}){
  return <g transform={xyz(x,y)}>
    <ellipse cx="8" cy="13.8" rx="28" ry="8" fill="#35584742" transform="rotate(25)"/>
    {[1,2].map(i=><g key={i} transform={xyz(i===1?6:32,14,3.7)+'matrix(1 .48 0 1 0 0)'}>
      <circle r="4.3" fill="#344645"/><circle r="2.1" fill="#cad4ca"/><circle r=".85" fill="#7e8077"/>
    </g>)}
    <Block x={0} y={0} w={39} d={13} z={5} h={4} c={dark}/>
    <Block x={-.8} y={-.5} w={27.5} d={14} h={13.7} z={8.3} c={delivery?['#f5fbf8','#ecf3f1','#bbd0cb']:edge}/>
    <path d="M-9 -8Q-3 -5 1 -6Q5 -7 10 -4" stroke="#438778" strokeWidth="2.2" fill="none"/>
    <Block x={27.5} y={.4} w={11} d={12} h={10} z={7} c={shade}/>
    <Face points={[[29,12.5,10],[37,12.5,10],[36,12.5,15],[29,12.5,15]]} fill="#375b5c"/>
    <Face points={[[38.6,1.2,15],[38.6,11.7,15],[38.6,11.7,10.5],[38.6,1.2,10.5]]} fill="#264c50"/>
    <Line points={[[39,1,6.5],[39,12,6.5]]} stroke="#f7e7cc" width={2}/>
  </g>
}

function Gradients({uid,variant}:{uid:string,variant:string}){
  const colors:Record<string,string[]>={glass:['#2b656b','#71988f'],glass2:['#204855','#416b6f'],light:['#db954e','#fff2a7'],bay:['#112e2a','#8b8d67'],
    roofA:variant==='freight'?['#76adc2','#4092b2']:['#4aa9a0','#2d8080'],
    roofB:variant==='freight'?['#207391','#144a69']:['#1a7475','#185960'],
    lawn:['#d6e3b6','#a4c5a5'],tile:['#fffefa','#d6dfce']}
  return <defs>
    {Object.entries(colors).map(([key,c])=><linearGradient key={key} id={uid+key} x1="0" y1="0" x2=".3" y2="1"><stop stopColor={c[0]}/><stop offset="1" stopColor={c[1]}/></linearGradient>)}
    {[['#c5d881','#579d65','#2a7862'],['#93c68c','#36856d','#1b594b'],['#ffda66','#e99728','#bc701b'],['#b6d781','#61a958','#2a7453']].map((colors,i)=><radialGradient key={i} id={uid+'tree'+i} cx=".26" cy=".18" r=".79">
      <stop stopColor={colors[0]}/><stop offset=".55" stopColor={colors[1]}/><stop offset="1" stopColor={colors[2]}/>
    </radialGradient>)}
    <radialGradient id={uid+'shadow'}><stop stopColor="#285d47" stopOpacity=".28"/><stop offset="1" stopColor="#34563c" stopOpacity="0"/></radialGradient>
  </defs>
}
export const Garden=memo(function Garden({sector,working=false,delivered=0,className=''}:{sector:Industry,working?:boolean,delivered?:number,className?:string}){
  const variant=stockShape(sector)
  const uid=useId().replace(/[^a-z\d]/ig,'')+'garden'
  const trees=(tuples:number[][])=>tuples.map(([x,y,r,tone],i)=><Tree key={i} uid={uid} x={x} y={y} r={r} tone={tone}/>)
  return <svg className={'garden '+(working?'working ':'')+className} viewBox="-224 -60 490 316" aria-hidden="true">
    <Gradients uid={uid} variant={variant}/>
    <ellipse cx="17" cy="147" rx="220" ry="104" fill={'url(#'+uid+'shadow)'}/>
    <g className="estate">
      <path d="M-206 93L18 212Q28 216 35 212L233 117V129Q233 134 222 139L39 226Q28 231 15 225L-197 123Q-206 118-206 114Z" fill="#b5cdbb"/>
      <path d="M-206 104L26 214V228Q22 228 15 225L-197 123Q-206 118-206 114Z" fill="#d1dbbd"/>
      <path d="M-198 92L-6 0Q0-3 8 1L226 106Q241 113 226 120L36 211Q26 216 15 210L-198 108Q-215 100-198 92Z" fill={'url(#'+uid+'lawn)'} stroke="#edf4db" strokeWidth="3"/>
      <Tile x={24} y={20} w={184} d={141} color="#cdd8c8"/>
      <Tile x={29} y={118} w={190} d={54} color="#dbe1d5"/>
      <Tile x={20} y={170} w={203} d={22} color="#8ba49f"/>
      <Tile x={193} y={19} w={22} d={161} color="#8ba49f"/>
      <Tile x={17} y={14} w={200} d={19} color="#a4b6af"/>
      <Tile x={16} y={15} w={19} d={171} color="#9dafaa"/>
      <Line points={[[18,181],[204,181],[204,22]]} width={1.6} stroke="#f8f4de" dash="10 9"/>
      <Line points={[[25,167],[191,167],[191,25]]} width={1.5} stroke="#fffbee"/>
      <Line points={[[22,194],[217,194],[217,18]]} width={1.55} stroke="#fffbee"/>
      {count(8).map(i=><Line key={i} points={[[42+14*i,133],[42+14*i,152]]} width={1.2} stroke="#f8f7ee"/>)}
      {trees([[7,24,11,1],[10,46,13,1],[6,70,12,0],[10,89,13,2],[10,110,10,3],[7,127,8,1],[11,150,14,0],[31,8,11,0],[52,8,13,1],[66,10,13,2],[81,6,8,3],[112,9,13,1],[132,10,10,0],[143,7,8,1],[172,9,15,3],[198,11,11,1]])}
      <Plant uid={uid} variant={variant} working={working}/>
      {trees([[183,41,11,0],[184,51,8,1],[183,73,10,2],[184,94,11,1],[185,112,9,3]])}
      <Office x={142} y={133} uid={uid}/>
      {[0,1,2].map(i=><g key={i} transform={xyz(44+i*12,134)}>
        <Block x={0} y={0} w={10.3} d={9.5} h={1.9} c={['#a08c67','#97714b','#a58853']}/>
        <Block x={.7} y={.6} z={1.9} w={8.9} d={8.5} h={i<delivered?12:7} c={i<delivered?gold:wall}/>
        <Line points={[[1,9.2,3],[9,9.2,3]]} stroke={i<delivered?'#fff9de':'#9da790'}/>
      </g>)}
      <g className="estate-truck"><Truck x={82} y={143} delivery={variant==='freight'}/></g>
      <g transform={xyz(212,50)+' scale(-.75 .75)'}><Truck x={0} y={0} shade={['#d3f1ef','#609b92','#347d70']}/></g>
      {trees([[129,146,8,3],[135,155,7,1],[31,147,10,2],[37,161,9,1],[221,68,10,1],[222,86,12,3],[225,120,12,1],[223,136,10,0],[225,161,11,2],[225,175,9,1],[218,191,8,3],[16,181,9,1],[29,199,11,0],[45,199,9,1],[70,199,8,3],[134,199,11,0],[153,200,14,2],[170,201,8,1],[181,200,10,0],[201,198,6,3]])}
      <g transform={xyz(88,202)}>
        <Block x={0} y={0} w={34} d={6} h={7} c={wall}/>
        <Line points={[[1,6,5],[33,6,5]]} stroke="#4b8a78" width={1.4}/>
        <Line points={[[1,6,2],[27,6,2]]} stroke="#9bb5a0" width={.9}/>
      </g>
      {working&&<g transform={xyz(136,75,84)}>
        {[0,1,2].map(i=><ellipse key={i} className="work-ping" rx="18" ry="8" fill="none" stroke="#e1bf6a" strokeWidth={2} style={{animationDelay:i*.62+'s'}}/>)}
      </g>}
    </g>
  </svg>
})
