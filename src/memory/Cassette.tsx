import {url,count} from './materials.tsx'
export function Cassette({id,playhead}:{id:string,playhead:number}){
  const p=playhead
  return <g transform="matrix(.959 -.104 .068 .934 9 25)">
    {[7,4,1].map((dy,i)=><rect key={i} y={dy} x={dy*.12} width="141" height="88" rx="7" stroke="#0b3029" strokeWidth=".85" fill={i===0?'#133d35':url(id+'dark')}/>)}
    <rect width="141" height="88" rx="6" stroke="#497964" strokeWidth=".7" fill={url(id+'panel')}/>
    <rect width="137" height="84.6" x="2" y="1.5" rx="5" fill="none" stroke="#dbefd4" strokeOpacity=".47" strokeWidth=".63"/>
    <rect width="141" height="88" rx="6" fill={url(id+'woven')} opacity=".47"/>
    <rect x="11" y="7" width="119" height="58" rx="7" stroke="#0e3227" strokeWidth="3" fill="#103c32"/>
    <rect x="11" y="6" width="119" height="58" rx="5.7" fill={url(id+'paper')}/>
    <rect x="11" y="6" width="119" height="58" rx="5.7" fill={url(id+'woven')} opacity=".51"/>
    <path d="M11 23H130V50H11Z" fill="#bd7c40"/>
    <path d="M11 24.2H130V49H11Z" fill={url(id+'fibre')}/>
    <rect x="17" y="10" width="10" height="9" fill="#305d51" rx="1.7"/>
    <text x="21.9" y="17.1" fill="#fcf6dd" fontFamily="Georgia,serif" fontSize="7.5" textAnchor="middle" fontWeight="bold">A</text>
    <path d="M32 18.4H96M101 18.4H123M17 59H58" stroke="#889281" strokeWidth=".9"/>
    <path d="M34.7 11.2v5.1m2.8-3.4v2.1m2.6-4.7v6.6m2.6-5v3.3m2.6-4.1v4.5m2.6-2.9v2m2.6-1v1" stroke="#a55e30" strokeWidth="1" strokeLinecap="round"/>
    <text x="56" y="16.1" fill="#1d5043" fontWeight="750" fontSize="6.3" letterSpacing="1.4">企业回访</text>
    <circle cx="119" cy="12.7" r="2.43" fill={p?'#e7562c':'#ae4c2e'}/>
    <rect x="26" y="22.5" width="90" height="29" rx="14.5" fill="#896137"/>
    <rect x="26" y="21.8" width="90" height="29" rx="14.5" fill={url(id+'dark')} stroke="#ffffec" strokeWidth=".97" strokeOpacity=".7"/>
    <defs><clipPath id={id+'tape-window'}><rect x="54" y="27.8" width="34" height="16" rx="2"/></clipPath></defs>
    <g clipPath={url(id+'tape-window')}>
      <rect x="54" y="27.8" width="34" height="16" fill={url(id+'starch')}/>
      <circle cx="41" cy="36" r={23-p*8.7} fill="#462a1f"/>
      <circle cx="101" cy="36" r={14.3+p*8.7} fill="#462a1f"/>
      <path d="M54 41H88" stroke="#1f251d" strokeWidth="1" opacity=".82"/>
      <path d="M57 28L54 39M63 28L60 39M80 28L77 39" fill="none" stroke="#fffff4" strokeWidth="3.5" opacity=".25"/>
    </g>
    <path d="M56 45.5v2M60 45.5v1M64 45.5v1M68 45.5v2M72 45.5v1M76 45.5v1M80 45.5v1M84 45.5v2" stroke="#f8f2cb" strokeWidth=".6"/>
    {[41,101].map((x,i)=><g key={i} transform={'translate('+x+' 36)'}>
      <circle r="11.1" fill="#172824" stroke="#81775f" strokeWidth=".58"/>
      <circle r="9.5" fill={url(id+'paper')} stroke="#9f976d" strokeWidth=".87"/>
      <circle r="6.7" fill="#192e29"/>
      <g transform={'rotate('+(p*947+i*17)+')'}>
        {count(6).map(n=><g key={n} transform={'rotate('+60*n+')'}>
          <rect x="-1.06" width="2.12" height="3.94" y="-8.49" rx=".35" fill="#f6f3d7"/>
          <path d="M-1.07 -4.47H1.07" stroke="#a79476" strokeWidth=".65"/>
          <circle cx="4" cy="-6.75" r=".7" fill="#aeaa87"/>
        </g>)}
      </g>
    </g>)}
    <path d="M12 51H129V57H12Z" fill="#1a574c" opacity=".89"/>
    <path d="M12 52H129M12 55.4H129" stroke="#f1c97a" strokeWidth=".75"/>
    {count(32).map(i=><path key={i} d={'M'+(13.2+i*3.7)+' 60h1.8'} stroke="#695425" opacity=".62"/>)}
    <path d="M22 88L27 70Q27.5 67 31 67H111Q114 67 115 70L119 88Z" fill={url(id+'dark')} stroke="#9bb095" strokeWidth=".64"/>
    <path d="M24 87L29 69H113L118 87" fill={url(id+'panel')}/>
    {[36,51,90,106].map((x,i)=><g transform={`translate(${x} ${i===1||i===2?78:81})`} key={x}>
      <circle r="3.52" fill="#658577" stroke="#13352a" strokeWidth="1.21"/>
      <circle r="2.96" fill="#18231e"/>
      <path d="M-1.8 2H2" stroke="#f9e7c2" strokeOpacity=".67"/>
    </g>)}
    {[[6,6],[135,6],[6,81],[135,81],[70.5,70]].map(([x,y],i)=><use href={'#'+id+'screw'} key={i} x={x} y={y}/>)}
    <rect x=".9" y=".9" width="139" height="85.3" rx="4.8" fill={url(id+'sheen')} opacity=".42"/>
  </g>
}
