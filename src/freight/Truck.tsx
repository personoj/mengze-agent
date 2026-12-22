import {memo} from 'react'

const count=(n:number)=>Array.from({length:n},(_,i)=>i)
export const refPaint=(name:string)=>'url(#'+name+')'
export const Ramp=({id,colors,y=false}:{id:string,colors:string[],y?:boolean})=>
  <linearGradient id={id} x1="0" y1="0" x2={y?0:1} y2={y?1:0}>{colors.map((c,i)=><stop key={i} offset={i/(colors.length-1)} stopColor={c}/>)}</linearGradient>

function Tires({tag}: {tag:string}){
  return <g id={tag+'tire'}>
    <ellipse cx="-3.1" cy="-1" rx="14.7" ry="14.9" fill="#182428"/>
    <circle r="15.3" fill={refPaint(tag+'rubber')} stroke="#212f2c" strokeWidth=".88"/>
    <g className="freight-rotate">
      {count(34).map(i=><path key={i} transform={'rotate('+i*360/34+')'} d="M-.38 -14.89L.35 -13.04" stroke="#506264" strokeWidth=".72"/>)}
      <circle r="12.3" fill="none" stroke="#272d2d" strokeWidth=".76" strokeDasharray="6.1 1 2.8 .7 .9 .4"/>
      <circle r="10.7" fill="none" stroke="#263e3a" strokeWidth=".55"/>
      <circle r="9.44" fill={refPaint(tag+'hub')} stroke="#101c1b" strokeWidth="1.4"/>
      <circle r="7.51" fill="#9ea89f" stroke="#ede8da" strokeWidth=".86"/>
      {count(7).map(i=><g key={i} transform={'rotate('+i*360/7+')'}>
        <ellipse cy="-5.88" rx="1.48" ry=".94" fill="#43545a" stroke="#65746f" strokeWidth=".5"/>
        <circle cy="-3.94" r=".59" fill="#e0e0cb" stroke="#42524e" strokeWidth=".26"/>
      </g>)}
      <circle r="3.55" fill={refPaint(tag+'hub')} stroke="#696554" strokeWidth=".59"/>
      <circle r="2.24" fill="#63716c" stroke="#384946" strokeWidth=".42"/>
    </g>
    <path d="M-13 3.6A13 13 0 0 1 8 -10" fill="none" stroke="#ffedbe" opacity=".19" strokeWidth="1.12"/>
  </g>
}

export const Lorry=memo(function Lorry({tag,full,seal,label,unitName}:{tag:string,full:boolean,seal:boolean,label:string,unitName:string}){
  const p=(k:string)=>refPaint(tag+k)
  return <g className="lorry" fill="none" strokeLinejoin="round">
   <defs>
    <Ramp id={tag+'rubber'} y colors={['#141f23','#243539','#364548','#394344','#141c21']}/>
    <Ramp id={tag+'hub'} colors={['#5e706f','#ffeac8','#9db0a8','#d9d7bd','#687a7a']}/>
    <Ramp id={tag+'bumper'} y colors={['#eef0df','#929e90','#48605b','#192b29']}/>
    <Ramp id={tag+'enamel'} y colors={['#7fb49e','#329680','#087366','#006355','#125f55','#01463f']}/>
    <Ramp id={tag+'cabin'} colors={['#0e5148','#259180','#42a18d','#178372','#0f655d']}/>
    <Ramp id={tag+'window'} y colors={['#132f35','#214649','#5b8485','#354d51']}/>
    <Ramp id={tag+'cover'} y colors={['#fffbe8','#ecead6','#cbcbb6','#a0af9d']}/>
    <Ramp id={tag+'strap'} colors={['#8d4a22','#efaa49','#ffe59a','#ae6f2d']}/>
    <radialGradient id={tag+'black'}><stop stopColor="#0c2828" stopOpacity=".54"/><stop offset="1" stopColor="#0e1211" stopOpacity="0"/></radialGradient>
    <Tires tag={tag}/>
   </defs>
   <ellipse cx="103" cy="108" rx="119" ry="13" fill={p('black')}/>
   <path fill="#142c2b" opacity=".19" d="M-5 101L6 97L201 96L222 109L193 113H26Z"/>
   {[34,66,157].map(x=><ellipse key={x} cx={x} cy="109.2" rx="23" ry="3.6" fill={p('black')}/>)}
   <path d="M17 75H186L181 95H69L18 92Z" fill="#303d3c" stroke="#162827"/>
   <path d="M7 79H138V89H6Z" fill={p('bumper')} stroke="#233a36" strokeWidth="1.1"/>
   <path d="M7 81H123" stroke="#e7ece1" strokeWidth=".96"/>
   <rect x="5" y="85" width="7" height="6" rx=".9" fill="#9f3f26" stroke="#543022" strokeWidth=".68"/>
   <rect x="5" y="86" width="5" height="1.7" fill="#ffc16c"/>
   <path d="M4 92H13L14 100L5 99" fill="#526866" stroke="#344742"/>
   <path d="M13 88V105L18 104V85" fill="#243535"/>
   <rect x="87" y="81" width="34" height="19" rx="3" fill={p('cover')} stroke="#394f49" strokeWidth="1.4"/>
   <rect x="116" y="84" width="18" height="15.8" rx="2" fill={p('rubber')} stroke="#101f1d" strokeWidth=".8"/>
   <path d="M94 81V100M112 81V100" stroke="#505954" strokeWidth="3"/>
   <path d="M95 81V100M113 81V100M118 89H132M118 94H132" stroke="#a0b8ab" strokeWidth=".83"/>
   <rect x="81" y="91" width="53" height="3" rx="1" fill={p('hub')}/>
   <path d="M14 91L20 79H77L83 91M136 94L142 81L163 76L174 95" stroke="#213432" strokeWidth="4.6"/>
   {[34,66,157].map(x=><use key={x} href={'#'+tag+'tire'} x={x} y={94}/>)}
   <g className="cab-spring">
    <path d="M7 67L26 57H136L128 71Z" fill="#b4c4b2" stroke="#416257" strokeWidth="1.3"/>
    <path d="M111 67V22L121 18V66" stroke="#334c4b" strokeWidth="1.55"/>
    <path d="M113 67V23L120 20V64" stroke={p('hub')} strokeWidth="2.7"/>
    {full&&<g>
      <path d="M14 61L20 54H117V68H14Z" fill="#4b675a"/>
      <path d="M14 62H119V67H14Z" fill="#af7537" stroke="#86532c" strokeWidth=".55"/>
      <path d="M15 63H116" stroke="#ffdc8e" strokeWidth="1.42"/>
      {[0,1].map(row=><g key={row}>
        {count(5).map(i=><use key={i} href={'#'+tag+(unitName==='吨'?(row?'cedar':'jade'):'slate')} transform={'translate('+(27+20.5*i-row*5.8)+' '+(19+row*5)+') scale(.514 .50)'}/>)}
      </g>)}
      <rect x="12" y="22" width="102" height="39" rx="3.5" fill="#fffee7" opacity=".067"/>
      <path d="M13 30H113M13 31H113M14 54H113" stroke="#ffffea" opacity=".33" strokeWidth=".79"/>
      <path d="M14 48L21 26L30 25L20 56L13 57M47 49L54 28H57L49 54H46M85 59L99 25H106L93 59" fill="#fffce6" opacity=".14"/>
      {[33,90].map(x=><g key={x}>
        <path d={'M'+x+' 70V24l7 -3'} stroke="#774424" strokeWidth="4.6"/>
        <path d={'M'+x+' 70V24l7 -3'} stroke={p('strap')} strokeWidth="3.8"/>
        <rect x={x-2.25} y="47" width="4.5" height="7" rx=".6" fill={p('hub')} stroke="#483924" strokeWidth=".53"/>
        <rect x={x-1.3} y="49" width="2.6" height="3" rx=".5" fill="#59401f"/>
      </g>)}
      <rect x="48" y="35" width="29" height="19" rx=".9" fill="#fbf7dd" stroke="#58634a" strokeWidth=".36"/>
      <text x="62.5" y="43.8" textAnchor="middle" fontSize="6.9" fill="#194f4d" fontWeight="660">{label.slice(0,4)}</text>
      {count(15).map(i=><rect key={i} x={51+i*1.51} y="47" width={i%3?.71:1.14} height="3.34" fill="#29413a"/>)}
      {seal&&<path d="M69 50L72 52L76 47" stroke="#bc5032" strokeWidth="1.45"/>}
    </g>}
    <path d="M4 66H125V80H4Z" fill={p('enamel')} stroke="#214d45" strokeWidth=".82"/>
    <rect x="3.8" y="65" width="121" height="2.1" fill={p('cover')}/>
    <rect x="6" y="69" width="112" height="8" rx=".9" fill="none" stroke="#91cec0" strokeWidth=".61"/>
    {count(6).map(k=><g key={k} transform={'translate('+(7+21.2*k)+' 0)'}>
      <rect y="66" width="4.1" height="12" rx=".6" fill="#3b9080" stroke="#16594f" strokeWidth=".73"/>
      <circle cx="2.25" cy="70" r=".79" fill="#d4d3b2"/>
      <rect x="3.3" y="78" width="7.3" height="1.9" fill={k%2?'#ffcb72':'#faf2cc'}/>
    </g>)}
    <path d="M121 28H115L115 65H122" fill="#347368" stroke="#163b38" strokeWidth="1.1"/>
    <rect x="119" y="32" width="4.7" height="43.5" rx="2.2" fill={p('hub')}/>
    <path d="M125 28L138 22H171Q183 23 185 31L195 63V85H182L169 76L126 72Z" fill={p('enamel')} stroke="#225a51" strokeWidth="1.18"/>
    <path d="M125 29L138 23Q139 21 146 21H169Q180 21 183 25L172 31Z" fill={p('cover')} stroke="#879c8e" strokeWidth=".88"/>
    <path d="M135 26L144 23H170Q179 23 180 25" stroke="#fffbe8" strokeWidth="1.4"/>
    <path d="M130 28H170Q176 28 178 39L185 62V89H174C168 74 145 70 137 92L126 91L124 83V35Q124 28 130 28Z" fill={p('cabin')} stroke="#11443e" strokeWidth="1.1"/>
    <path d="M125 34Q122 27 131 27H171Q175 27 177 34Z" fill={p('cover')}/>
    <path d="M127 35H175" stroke="#fef6d8" strokeWidth=".68"/>
    <path d="M130 39Q130 36 134 36H163L168 59H131Z" fill={p('window')} stroke="#0c433e" strokeWidth="1.6"/>
    <path d="M138 37H145L136 57H132M155 37H160L149 57H144" fill="#bfddd5" opacity=".38"/>
    <path d="M138 57V38M163 38L168 58" stroke="#153b39" strokeWidth="1.8"/>
    <path d="M167 36H176L184 59H171Z" fill="#243d3e" stroke="#153e3b"/>
    <path d="M179 34L185 31Q193 51 194 58L186 62Z" fill={p('window')} stroke="#142e32"/>
    <path d="M180 36L184 34L188 46L184 48Z" fill="#bfd6cf" opacity=".5"/>
    <path d="M127 37V79L137 81Q145 70 163 74L169 76L170 60L162 36H132" stroke="#0e524a" strokeWidth=".88"/>
    <rect x="132" y="63" width="7.7" height="2.36" rx=".8" fill="#113f39"/>
    <path d="M133 63.5H139" stroke="#cbdaae" strokeWidth=".57"/>
    <path d="M128 70H147C162 70 164 62 181 63M177 65H184" stroke="#f7dea3" strokeWidth="1.3"/>
    <path d="M184 43L190 40L193 53L185 54" stroke="#132c2d" strokeWidth="1.45"/>
    <rect x="186" y="40" width="6" height="12" rx="1.9" fill={p('bumper')} stroke="#112d2b" strokeWidth=".85"/>
    <path d="M174 77H184V91H175L171 84M182 64L194 60V77L185 82" fill={p('enamel')}/>
    <path d="M184 68L194 64M184 71L194 67M184 74L194 70" stroke="#183a37" strokeWidth="1.88"/>
    <path d="M182 77L195 73V79L182 83Z" fill="#fff9d9" stroke="#e2bf72" strokeWidth=".84"/>
    <rect x="176" y="78" width="6" height="3.6" rx=".4" fill="#f7aa43"/>
    <path d="M176 85L196 80L197 88L177 94L173 92Z" fill={p('bumper')} stroke="#27493f" strokeWidth=".85"/>
    <rect x="126" y="92" width="10" height="3" rx="1.1" fill={p('bumper')}/>
    <path d="M174 93L180 93M140 76Q156 68 168 78" stroke="#95beab" strokeWidth="1.06"/>
   </g>
  </g>
})
