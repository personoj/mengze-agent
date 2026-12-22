import { memo, useId } from 'react'
import type { Agent, Seat } from '../../shared/meeting.ts'

export const people = {
  知微: { job:'产业信息助手', short:'产业信息', verb:'查资料、回访企业，核实并更新地方档案', entry:'今天要查哪份资料？', color:'#106f60', tone:'jade', subjects:['整理走访纪要','查找企业联系人','核实一项数据','准备企业回访'] },
  衡策: { job:'招商决策智能体', short:'招商决策', verb:'寻找合适的企业，判断项目值不值得招', entry:'哪个项目值得往下谈？', color:'#275980', tone:'blue', subjects:['研判一个项目','比较招商城市','测算订单覆盖率','核对园区承载条件'] },
  观澜: { job:'产业发展研判智能体', short:'产业研判', verb:'找出产业发展瓶颈，判断全县先做什么', entry:'从哪一项产业问题开始？', color:'#956023', tone:'gold', subjects:['找出共性瓶颈','研判县域共生模式','梳理地方发展目标','比较产业优先级'] },
} as const

export function Mark({size=36}:{size?:number}){
  return <svg width={size} height={size} viewBox="0 0 48 48" fill="currentColor" className="mz-mark" aria-hidden="true">
    <path d="M4 19C12 17 15 8 23 8c6 0 11 7 20 7-6 4-13 2-17 0C15 10 14 22 4 19Zm-1 6c10 1 14-8 23-5 7 3 10 4 19 .5-7 8-14 8-21 5-8-3-14 6-21-.5Zm1 6c8 1 14-5 22-1 7 2 11 1 17-1-6 8-13 9-21 6-8-3-12 3-18-4Zm6 6c6 1 8-2 15 1 3 1 6 1 11 0-8 6-19 6-26-1Z"/>
    <circle cx="35" cy="8.5" r="4" fill="#e79456"/>
  </svg>
}

export const Badge=memo(function Badge({who,size=36,active=false}:{who:Seat,size?:number,active?:boolean}){
  if(who==='联合会商')return <span className="mz-badge all" style={{width:size,height:size}}><Mark size={size*.86}/></span>
  return <span className={'mz-badge '+people[who].tone+(active?' acting':'')} style={{width:size,height:size}}>
    <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" aria-hidden="true">
      {who==='知微'?<>
        <circle cx="17.6" cy="17.2" r="9.9" strokeWidth="2.4"/>
        <path d="M24.7 24.5 32 32" strokeWidth="3.7"/><path d="M10 18Q14 15 18 17T26 16M12 21.5Q16 19 19 21T25 20.5" strokeWidth="1.6"/>
        <circle cx="20" cy="12.6" r="1.9" fill="#d58e43" stroke="none"/>
      </>:who==='衡策'?<>
        <path d="M20 9V29M14 31Q20 27 26 31M7 14Q13 14 20 11Q27 14 33 14"/>
        <path d="M6 23 10 14 14 23M26 23 30 14 34 23" strokeWidth="1.35"/>
        <path d="M5 23Q10 30 15 23ZM25 23Q30 30 35 23Z" fill="currentColor" strokeWidth="1.5"/>
        <circle cx="20" cy="8" r="2.6" fill="#ce9850" stroke="none"/>
      </>:<>
        <circle cx="26" cy="11.3" r="4.4" fill="#d99640" stroke="none"/>
        <path d="M6 24Q12 21 16 10Q19 14 21 18T26 20L29 17 35 24M8 27Q17 24 21 27T33 26M12 31q5-2 9 0t8-.5"/>
        <path d="M13 22 16 18 20 22" strokeWidth="1.3"/>
      </>}
    </svg>
  </span>
})

type Refs={p:string,f:(k:string)=>string}
function Paint({p,who}:{p:string,who:Agent}){
 const base=who==='衡策'?['#b5dbdf','#5887a0','#325e7f','#153953']:who==='知微'?['#ade5ce','#47a791','#237b6c','#124c42']:['#dfc692','#b58848','#90632f','#583d22']
 const ramps: Record<string,string[]> = {
  enamel:base, base:[base[2],base[1],base[0],base[1],base[2],base[3]],
  brass:['#8c5327','#deb060','#fff4c3','#c48d44','#8a5123','#e8b96d','#875928'],
  sun:['#fff4ac','#ffc05b','#d68436'],edge:['#fff6d6','#e9ce89','#ab743a'],
  spine:['#ad8546','#e7bf6d','#f5dda0','#b37b37'],sea:['#94c6b2','#def5dc','#ead49c','#8abbab','#367b6f'],
  paper:['#fffdf3','#fbf6de','#e3d6b5'],hill:['#95c7ae','#4a9986','#246d60','#114b47'],
  lake:['#e4f8e8','#94dacb','#539d95','#2d6b70'],lens:['#effffb','#b3f1e5','#63c2ae','#23695e']
 }
 return <defs>
   {Object.entries(ramps).map(([key,c])=><linearGradient key={key} id={p+key} x1="0" x2={key==='sea'||key==='sun'||key==='hill'||key==='lake'?'0':'1'} y1="0" y2={key==='brass'||key==='base'||key==='spine'?'0':'1'}>
     {c.map((color,i)=><stop key={i} offset={i/(c.length-1)} stopColor={color}/>)}
   </linearGradient>)}
   <radialGradient id={p+'sheen'} cx=".39" cy=".31" r=".7"><stop stopColor="#ffffff" stopOpacity=".94"/><stop offset=".62" stopColor="#effffb" stopOpacity=".28"/><stop offset=".87" stopColor="#279580" stopOpacity=".22"/><stop offset="1" stopColor="#144436" stopOpacity=".54"/></radialGradient>
   <radialGradient id={p+'glow'}><stop offset="0" stopColor="#fff" stopOpacity=".99"/><stop offset="1" stopColor={base[0]} stopOpacity="0"/></radialGradient>
   <radialGradient id={p+'shade'}><stop stopColor={base[3]} stopOpacity=".45"/><stop offset=".63" stopColor={base[2]} stopOpacity=".14"/><stop offset="1" stopColor={base[0]} stopOpacity="0"/></radialGradient>
   <clipPath id={p+'vista'}><circle cx="117" cy="102" r="68"/></clipPath>
   <clipPath id={p+'eye'}><circle cx="125" cy="98" r="36.5"/></clipPath>
 </defs>
}

function Tome({f}:Refs){
 return <g>
  <g transform="rotate(-14 103 128)">
    <rect x="38" y="58" rx="5" width="99" height="116" fill={f('enamel')} stroke="#1e6056"/>
    <rect x="43" y="61" rx="2" width="92" height="108" fill="none" stroke="#c9dfb4" strokeWidth="1.2"/>
    <path d="M52 62V170" stroke="#15453f" opacity=".7" strokeWidth="3"/>
    {[0,1,2,3,4].map(i=><path key={i} d={`M38 ${71+i*21}h16`} stroke={f('brass')} strokeLinecap="round" strokeWidth="3"/>)}
  </g>
  <g className="mz-page">
   <g transform="rotate(10 120 88)"><rect x="74" y="34" width="96" height="127" rx="4" fill={f('paper')} stroke="#ac965e"/><path d="M83 44H161V151H83Z" fill="none" stroke="#cead70"/>
   {Array.from({length:7},(_,i)=><path key={i} d={'M'+(93+i*10)+' 52v83'} stroke="#c2af83" strokeDasharray="2 1 5 2"/>)}</g>
   <g transform="rotate(-3 111 105)"><rect x="57" y="42" width="98" height="127" rx="3" fill={f('paper')} stroke="#b19457"/>
    <rect x="63" y="48" width="86" height="115" rx="1" stroke="#c9ae74" fill="none"/>
    <path d="M73 57h44M73 61h26M73 142h48M73 151h34" stroke="#597d69" strokeWidth="2.7"/><path d="M73 65h34M73 70h52M73 75h21M73 80h25M73 85h58M73 132h28M73 136h52" stroke="#b1a98a" strokeWidth="1.6"/>
    <rect x="126" y="143" width="13" height="12" rx="1.2" fill="none" stroke="#be7249" strokeWidth="1.6"/><path d="M129 146h7v3h-7v3h7" stroke="#be7249" fill="none"/>
    <path d="M71 127v-13l9-10 5 9 7-16 9 7 20-19 16 29v13Z" fill={f('hill')} opacity=".7"/>
   </g>
  </g>
  <g className="mz-glass">
   <g transform="rotate(-43 125 98)">
    <path d="M119 137h12v15h-12z" fill={f('brass')}/>
    <rect x="116" y="147" width="18" height="60" rx="9" fill={f('base')} stroke="#694729" strokeWidth="1.5"/>
    {[150,154,198].map(i=><rect key={i} x="116" y={i} width="18" height={i===154?2:4} rx="1" fill={f('brass')}/>)}
    <path d="M122 159V193" stroke="#f3fff6" strokeLinecap="round" strokeWidth="2" opacity=".68"/>
   </g>
   <circle cx="125" cy="98" r="44" fill={f('brass')} stroke="#83582c" strokeWidth="1.1"/>
   <circle cx="125" cy="98" r="42" stroke={f('edge')} strokeWidth="2" fill="none"/>
   <circle cx="125" cy="98" r="39" fill="#2d6557" stroke="#98682d" strokeWidth="1.8"/>
   <circle cx="125" cy="98" r="36.5" fill={f('lens')}/>
   <g clipPath={f('eye')}>
    <circle cx="139" cy="83" r="7" fill="#f5b65b"/>
    {[0,6,12].map((y,i)=><path key={i} transform={`translate(0 ${y})`} d="M82 103Q90 99 97 90Q106 85 112 97Q122 107 131 100T157 94L167 100V137H80Z" fill={['#8ebbaa','#639f8a','#227864'][i]}/>)}
    <path d="M79 114Q101 109 119 117T165 114M82 121Q101 115 123 123T173 111" fill="none" stroke="#f2ffee" strokeWidth="1.8"/>
    <path className="mz-lustre" d="M87 55L67 128L81 136L104 58ZM110 57L86 132L91 135L115 60Z" fill="#fff"/>
   </g>
   <circle cx="125" cy="98" r="36.5" fill={f('sheen')}/><path d="M97 88Q104 71 121 69" stroke="white" strokeWidth="3.6" opacity=".9" fill="none" strokeLinecap="round"/>
   <path d="M97 119Q123 145 150 116" stroke="#e6fff1" fill="none" strokeWidth="1.7" opacity=".8"/>
  </g>
 </g>
}
function Scales({f}:Refs){
 return <g>
  <circle cx="119" cy="99" r="75" stroke="#6397a5" strokeWidth=".8" fill="none" opacity=".4"/>
  {Array.from({length:56},(_,i)=><path key={i} d={'M119 25v'+(i%7?3:7)} stroke="#8d8465" strokeWidth={i%7?1:2} transform={'rotate('+i*360/56+' 119 99)'} opacity=".48"/>)}
  <g opacity=".66" className="mz-buildings">
   {[46,67,52,31,59,84,44,52].map((h,i)=>{
     const x=59+i*15,y=154-h
     return <g key={i}><path d={`M${x} ${y}l9 -4 6 4v${h}h-15Z`} fill="#c5dada"/><path d={`M${x+9} ${y-4}l6 4v${h}h-6Z`} fill="#7fa5b4"/>
      {Array.from({length:Math.floor(h/6)},(_,j)=><path key={j} d={`M${x+1} ${y+2+j*6}l6 -1`} stroke="#f0ffff" strokeWidth="2"/>)}
     </g>})}
  </g>
  <path d="M61 164q56-20 117 0v11q-58 19-117 0Z" fill={f('base')} stroke="#1e4456"/>
  <ellipse cx="119.5" cy="164" rx="58.5" ry="10" fill={f('enamel')} stroke={f('edge')} strokeWidth="2"/>
  <path d="M64 172q56 16 111 0" fill="none" stroke="#ffea9c" strokeWidth="1.8"/>
  <path d="M91 160Q119 168 147 160l-5-7q-23-10-46 0Z" fill={f('brass')} stroke="#ab8245"/>
  <path d="M102 153q9-12 10-37l3-61h10l3 61q2 26 10 37q-18 6-36 0Z" fill={f('base')} stroke="#7c7950" strokeWidth="1.5"/>
  <rect x="110" y="135" width="20" height="5" rx="2" fill={f('brass')}/>
  <path d="M115 50Q101 40 120 20Q138 40 125 50Z" fill={f('brass')} stroke="#9a672d"/>
  <path d="M120 29q-10 10 0 17q10-7 0-17" fill={f('enamel')}/>
  <g className="mz-beam">
   <path d="M37 71Q79 65 110 56Q120 43 130 56Q159 65 203 71L196 77Q166 77 130 66Q120 78 110 66Q75 77 44 77Z" fill={f('enamel')} stroke={f('edge')} strokeWidth="2.7"/>
   <path d="M46 72Q74 72 106 62M194 72Q166 72 134 62" fill="none" stroke="#f6e7c5" strokeWidth="1.4"/>
   {[47,193].map((x,i)=><g key={i} transform={'translate('+x+' 72)'}>
    <g className="mz-pan">
     <circle r="5" fill={f('edge')} stroke="#92662c"/>
     <path d="M-26 53 0 3 26 53M0 4V56" fill="none" stroke="#986f37" strokeWidth="1.6"/>
     <path d="M-24 50 0 4 24 50" fill="none" stroke="#fff0bb"/>
     <ellipse cy="52" rx="29" ry="5" fill={f('brass')}/>
     <path d="M-29 52Q0 85 29 52Q0 60-29 52Z" fill={f('enamel')} stroke={f('edge')} strokeWidth="2.4"/>
     <path d="M-19 57Q0 68 18 57" stroke="#f0e9c7" fill="none" strokeWidth=".9"/>
     {[-1,0,1].map(k=><g key={k}><rect x={-11+k*3} y={45+k*3} rx="1.2" width="21" height="4" fill={f('brass')}/><ellipse cx={k*3} cy={45+k*3} rx="10.5" ry="1.95" fill="#f3ce79" stroke="#b78538" strokeWidth=".65"/></g>)}
     <circle cy="69" r="3.1" fill={f('sun')}/>
    </g>
   </g>)}
   <circle cx="120" cy="61" r="11" fill={f('brass')} stroke="#a67536"/>
   <circle cx="120" cy="61" r="7" fill={f('enamel')} stroke="#ffe4a8" strokeWidth="1.6"/>
   <circle cx="118" cy="59" r="1.8" fill="white"/>
  </g>
 </g>
}

function Landscape({f}:Refs){
 return <g>
   <circle cx="117" cy="102" r="74" fill={f('brass')} stroke="#a5783c"/>
   <circle cx="117" cy="102" r="71.5" stroke="#fff2bc" fill="#97682e" strokeWidth="1.4"/>
   <circle cx="117" cy="102" r="69" stroke="#765d2b" fill={f('paper')}/>
   <g clipPath={f('vista')}>
    <circle className="mz-sun" cx="139" cy="69" r="22" fill={f('sun')}/>
    <path d="M39 100 59 78 74 80 91 66 108 84 120 80 130 87 147 71 155 79 175 58 194 87V150H39Z" fill="#bdceb4"/>
    <path d="M39 110 65 94 82 98 99 86 118 105 147 95 165 83 193 70V156H39Z" fill="#88afa0"/>
    <g className="mz-cloud"><path d="M0 93Q50 86 75 90T210 84Q140 99 0 96M22 70Q110 69 157 57Q110 73 22 70" fill="#fffde8" opacity=".76"/></g>
    <rect x="40" y="101" width="154" height="80" fill={f('sea')}/>
    <path d="M121 103Q157 109 121 115T138 127T112 161" fill="none" stroke="#fff5c0" strokeWidth="4" opacity=".85"/>
   </g>
   <path d="M17 141Q38 131 44 108L58 91 68 82 79 56 87 69 90 83 98 91 105 105 118 118Q59 145 17 141Z" fill={f('hill')} stroke="#739575"/>
   <path d="M35 127 60 94 74 79 79 57 80 82 72 108 82 99 67 121 52 133Z" fill="#bfd4a3"/>
   <path d="M79 59 76 83 64 116 69 94 50 118 66 91Z" fill="#f4dfa3"/>
   <path d="M89 86 85 112 92 110 94 104 101 118 69 122Z" fill="#174e48"/>
   <path d="M132 119 158 97 169 71 181 83 184 92 190 95 201 112 222 126Z" fill={f('hill')}/>
   <path d="M143 116 160 97 169 72 170 94 165 114 177 106 181 115Z" fill="#a7c1a2"/>
   <path d="M136 136Q162 130 168 119T192 113T222 126Q196 149 136 136Z" fill={f('hill')}/>
   <g fill="#235948">{[[58,130,23],[66,127,16],[47,135,13],[179,127,22],[187,129,14],[170,132,13]].map(([x,y,h])=><path key={x} d={`M${x} ${y}v-4h-6l4-5h-3l5-6h-3l4 ${13-h} 5 ${h-13}h-3l5 6h-3l4 5h-6v4Z`}/>)}</g>
   <path d="M19 142Q42 133 74 139T148 146T213 135Q177 160 117 155T19 142Z" fill={f('hill')}/>
   <path d="M42 151Q68 139 103 152T193 148Q162 172 109 164T42 151Z" fill={f('lake')} stroke="#f8e9b8"/>
   <path d="M63 165T78 161Q110 166 125 165T176 160Q134 190 63 165" fill={f('enamel')}/>
   <path d="M58 148Q72 143 101 150T182 148M80 166Q138 177 170 162" fill="none" stroke="#ffd993" strokeWidth="2"/>
   <g className="mz-skiff"><path d="M97 132q12 2 27-2l-5 5h-16Z" fill="#754527"/><path d="M111 131V109L101 127Z" fill="#fffbed" stroke="#b7915d"/><path d="M113 113 119 128H113Z" fill="#e0a65d"/></g>
   <path className="mz-flock" d="M103 65q3-2 7 2q3-6 9-6M126 57q3-2 5 1q1-4 5-4" fill="none" stroke="#254e4d" strokeWidth="1.6"/>
   <path d="M94 96 98 110 106 116M85 77 87 86 82 99M178 96 182 102 190 105M175 95 168 105" stroke="#edcc83" strokeWidth=".95" fill="none" strokeLinecap="round"/>
   <path d="M20 137Q53 153 107 135M148 141Q177 142 208 129" fill="none" stroke="#dfb563" strokeWidth="1.3"/>
 </g>
}
export const Portrait=memo(function Portrait({who,className=''}:{who:Agent,className?:string}){
  const p='mz'+useId().replace(/\W/g,'')
  const f=(k:string)=>'url(#'+p+k+')'
  const shade=people[who].color
  return <svg aria-hidden="true" viewBox="0 0 240 220" className={'mz-portrait '+className}>
    <Paint p={p} who={who}/>
    <ellipse cx="120" cy="112" rx="118" ry="110" fill={f('glow')}/>
    <ellipse cx="120" cy="188" rx="102" ry="24" fill={f('shade')}/>
    {[0,1,2].map(i=><ellipse key={i} className="mz-ring" cx="119" cy="187" rx={58+i*17} ry={11+4*i} fill="none" stroke={shade} opacity={.34-i*.085} strokeWidth={1.4-i*.2} style={{animationDelay:-i*1.8+'s'}}/>)}
    <g className="mz-orbit"><circle cx="119" cy="104" r="93" fill="none" stroke={shade} strokeDasharray="1.4 6" opacity=".35"/>
    <circle r="3.3" cx="54" cy="37" fill={f('sun')}/><circle r="2.6" cx="205" cy="69" fill={f('enamel')}/></g>
    <g className="mz-floating">
      {who==='知微'?<Tome p={p} f={f}/>:who==='衡策'?<Scales p={p} f={f}/>:<Landscape p={p} f={f}/>}
    </g>
    {[[190,34,1],[32,96,.75],[200,155,.65]].map(([x,y,s],i)=><g key={x} transform={`translate(${x} ${y}) scale(${s})`}><path className="mz-star" d="M0-9Q1-1 7 0Q1 1 0 9Q-1 1-7 0Q-1-1 0-9" style={{animationDelay:-i*1.3+'s'}} fill="#daaa51"/></g>)}
  </svg>
})

