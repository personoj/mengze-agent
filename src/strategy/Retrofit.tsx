import {memo} from 'react'
import {Block,Panel,Roller,Post,Rule,brass,amber,blue,enamel,graphite,steel,paint,MillLight,seq,xyz} from './MillParts.tsx'

function wheel(teeth:number,r:number){
  const tooth=2*Math.PI/teeth
  return seq(teeth*4).map(k=>{
    const a=(Math.floor(k/4)+[.01,.15,.42,.56][k%4])*tooth
    const radius=r+((k%4===1||k%4===2)?1.85:-2.2)
    return (k?'L':'M')+(Math.cos(a)*radius).toFixed(2)+' '+(Math.sin(a)*radius).toFixed(2)
  }).join('')+'Z'
}
function Gear({id,x,y,r,n,reverse=false}:{id:string,x:number,y:number,r:number,n:number,reverse?:boolean}){
  const cut=wheel(n,r),ink=paint(id+(reverse?'alum':'rim'))
  return <g transform={`translate(${x} ${y})`}>
    <circle cx="3" cy="2" r={r+2} fill="#152f3796"/>
    <g className={reverse?'rotor-pinion':'rotor-gear'}>
      <path d={cut} stroke="#403c2b" fill={ink} strokeWidth="1.15"/>
      <circle r={r-4.1} stroke="#f4f8e9" strokeWidth="1"/>
      <circle r={r*.67} fill={ink} stroke="#52635b" strokeWidth=".85"/>
      {seq(6).map(i=><g key={i} transform={`rotate(${i*60})`}>
       <circle cy={-r*.482} r={r*.146} fill="#294448" stroke="#f6e2bd" strokeWidth=".78"/>
       <path d={`M0 ${-r+4.5} V${-.68*r}`} stroke="#f7f6da" strokeWidth=".6" opacity=".87"/>
      </g>)}
      <circle r={r*.273} stroke="#495458" fill={paint(id+'alum')}/>
      <circle r={r*.148} stroke="#f6fae4" strokeWidth=".7" fill="#1b4245"/>
      <path d={`M0 ${-r*.17}v${-r*.14}`} stroke="#364f47" strokeWidth="1.1"/>
    </g>
  </g>
}

export const Retrofit=memo(function Retrofit({id,on}:{id:string,on:boolean}){
 return <>
  <ellipse cx="60" cy="74" rx="135" ry="47" fill={paint(id+'shadow')}/>
  <Block x={26} y={19} z={1} w={171} d={68} h={6} tone={graphite}/>
  <Block x={29} y={18} z={6} w={166} d={70} h={23} tone={blue}/>
  <Block x={26} y={15} z={29} w={171} d={75} h={5} tone={steel}/>
  <Panel x={30} y={88} z={27}>
    {[0,1,2,3].map(j=><g key={j} transform={`translate(${j*40} 0)`}>
      <rect x="2" width="38" height="19" fill="#285d65" stroke="#a9cbd1" strokeWidth=".6"/>
      <path d="M6 5h20m-20 3h20m-20 3h20m-20 3h20" stroke="#98ad9b" strokeWidth=".7"/>
      <rect x="33" y="4" width="3" height="3" fill="#e6e7cb"/>
    </g>)}
  </Panel>
  <Rule p={[27,90,31]} q={[197,90,31]} w={1.9} c="#faf1ba"/>
  {seq(9).map(i=><Block x={38+i*17.3} y={25} z={34} w={9.8} d={56} h={3.4} tone={enamel} key={i}/>)}
  {[[37,28],[166,28],[37,68],[166,68]].map(([x,y])=><g key={x+.01*y}>
    <Block x={x-5} y={y-5} z={34} w={17} d={17} h={16} tone={blue}/>
    <Post id={id} x={x+3} y={y+3} z={45} r={5.2} h={36}/>
    <Post id={id} x={x+3} y={y+3} z={72} r={6.3} h={4}/>
  </g>)}
  <Block x={46} y={17} z={35} w={100} d={10} h={40} tone={graphite}/>
  <Block x={60} y={27} z={42} w={74} d={52} h={6.6} tone={amber}/>
  {[73,105,137].map((x,i)=><Roller id={id} x={x} y={27} z={53} d={40} r={12} style={i===1?'gold':'roller'} key={i} end/>)}
  <g className="retrofit-head">
    <Block x={34} y={16} z={76} w={146} d={67} h={10} tone={enamel}/>
    <Block x={34} y={16} z={81} w={146} d={67} h={4} tone={amber}/>
    <Block x={53} y={29} z={86} w={95} d={36} h={9} tone={blue}/>
    <Block x={69} y={35} z={94} w={41} d={23} h={4} tone={graphite}/>
    {seq(6).map(i=><Rule key={i} p={[72+i*6.4,38,98.5]} q={[72+i*6.4,55,98.5]} c="#a0b7b4" w={1.6}/>)}
    {[[42,29],[170,29],[42,72],[170,72]].map(([x,y])=><Post key={x+y/100} id={id} x={x} y={y} z={86} r={3.8} h={5}/>)}
    <Panel x={53} y={84} z={82}>
      <rect x="0" y="-2" width="95" height="4.2" fill="#ffc355"/>
      {seq(12).map(i=><path key={i} d={`M${3+i*7.82} -2l-2 4h4l2 -4Z`} fill="#4f452a"/>)}
    </Panel>
  </g>
  <Block x={36} y={76} z={37} w={111} d={10} h={36} tone={graphite}/>
  <Panel x={36} y={87} z={72}>
    <path d="M2 32V3H108V32Z" fill="#1f474d" stroke="#9ba9a4"/>
    <Gear id={id} x={25} y={16} r={21} n={18}/>
    <Gear id={id} x={60} y={18} r={14} n={12} reverse/>
    <Gear id={id} x={95} y={16} r={21} n={18}/>
  </Panel>
  <Block x={177} y={42} z={34} w={14} d={26} h={33} tone={enamel}/>
  <Block x={178} y={42} z={64} w={13} d={26} h={6} tone={brass}/>
  <Panel x={191.5} y={66} z={61} side>
    <rect width="20" height="13" fill="#103d43" stroke="#ebf4e5" strokeWidth="1.7"/>
    <path d="M2 8l3 -1 2 -4 2 8 2 -4 3 1 2 -3" stroke={on?'#83ecc9':'#699a9a'}/>
    {[3,10,17].map(x=><circle key={x} cx={x} cy={19} r={1.85} fill={x===10?'#c26f38':'#386e61'}/>)}
  </Panel>
  <MillLight id={id} x={183} y={47} z={69} on={on}/>
 </>
})
