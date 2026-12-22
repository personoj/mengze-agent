import {memo} from 'react'
const maps:Record<string,string[]>={
 brass:['#614127','#ad713c','#ebc678','#fff1b2','#cb8d45','#efc982','#85512a'],
 silver:['#4a615a','#a9bdb3','#fcfff0','#bdc8bd','#8e9f93','#f2f7eb','#7d9186'],
 paper:['#e2d7b8','#fffbe8','#fffdf4','#faf8eb','#ebdfc2'],
 book:['#0d483d','#267365','#145548','#276f5a','#17483b'],
 fibre:['#a26932','#e0ab5d','#f4cb85','#e4b06c','#ad683c'],
 dark:['#0b201f','#1d514a','#286055','#0e342e','#0b2721'],
 panel:['#286056','#0d483f','#1c6655','#245748'],
 starch:['#aec3b1','#dbe2c6','#f9f8e8','#ece9d8','#cfdbc0'],
 nozzle:['#424d48','#7f9088','#a0b1a6','#9da593','#444b44'],
 red:['#992e1c','#d55d33','#cc4f2c','#8b3925'],
 pine:['#153d34','#2d7563','#95c184','#40694f','#295648']
}
const tilted=['paper','book','starch','dark','panel','fibre','pine']
export const url=(key:string)=>'url(#'+key+')'
export const count=(n:number)=>Array.from({length:n},(_,i)=>i)
export const Material=memo(function Material({id}:{id:string}){
  return <defs>
    {Object.entries(maps).map(([k,cs])=><linearGradient key={k} id={id+k} x1=".01" y1="0" x2="1" y2={tilted.includes(k)?'.77':'.02'}>
      {cs.map((color,i)=><stop key={i} stopColor={color} offset={i/(cs.length-1)}/>)}
    </linearGradient>)}
    <linearGradient x2="0" y2="1" id={id+'depth'}>
      <stop stopColor="#335148" stopOpacity=".46"/><stop offset=".26" stopColor="#496555" stopOpacity="0"/><stop offset=".84" stopColor="#549082" stopOpacity=".11"/><stop offset="1" stopColor="#1d372c" stopOpacity=".5"/>
    </linearGradient>
    <linearGradient x2=".88" y2=".6" id={id+'sheen'}>
      <stop stopColor="#fffde8" stopOpacity="0"/><stop offset=".17" stopColor="#ffffff" stopOpacity=".35"/><stop offset=".36" stopColor="#fefde7" stopOpacity=".03"/><stop offset=".47" stopColor="#fffbe3" stopOpacity=".06"/><stop offset=".5" stopColor="#d7dbc8" stopOpacity=".15"/><stop offset=".58" stopColor="#a09578" stopOpacity=".05"/><stop offset="1" stopColor="#302b1e" stopOpacity=".12"/>
    </linearGradient>
    <radialGradient id={id+'shade'}><stop stopColor="#233322" stopOpacity=".48"/><stop offset=".52" stopColor="#2e3321" stopOpacity=".22"/><stop offset="1" stopColor="#625a38" stopOpacity="0"/></radialGradient>
    <radialGradient id={id+'knob'} cx=".28" cy=".17" r=".9"><stop stopColor="#fffce9"/><stop offset=".29" stopColor="#f8e2b5"/><stop offset=".75" stopColor="#cc9f5e"/><stop offset="1" stopColor="#80562d"/></radialGradient>
    <pattern id={id+'woven'} width="1.6" height="1.84" patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
      <path d="M0 .5h1M.22 1.5h.92" stroke="#fffbe9" strokeWidth=".3" strokeOpacity=".55"/><path d="M.38 .72H1.4M0 1.7H.92" stroke="#302812" strokeWidth=".27" strokeOpacity=".36"/>
    </pattern>
    <g id={id+'screw'}>
      <circle cy=".32" r="2.05" fill="#041710" opacity=".8"/>
      <circle r="1.63" fill={url(id+'silver')}/>
      <path d="M-.8 0H.8M0 -.8V.8" stroke="#3b412f" strokeWidth=".51" transform="rotate(30)"/>
    </g>
  </defs>
})
export function SteelClip({id}:{id:string}){
  return <g transform="rotate(12)">
    <path d="M4.25 2V21Q4 26-.3 26Q-5 26-5 21V1Q-5-4.9 0-4.9Q5-4.9 5 1V6" fill="none" stroke="#695937" strokeOpacity=".42" strokeWidth="2.3" transform="translate(.98 1.1)"/>
    <path d="M-1.8 6V21Q-1.8 23 0 23Q2 23 2 20.7V2Q2-1.9-1.5-1.9Q-4.4-1.9-4.4 2V21Q-4.4 25.4.28 25.4Q5 25.4 5 20V.4Q5-5.2-.5-5.2Q-5.5-5.2-5.5.4V4" fill="none" stroke="#62421e" strokeWidth="1.8" strokeLinecap="round"/>
    <path d="M-1.8 6V21Q-1.8 23 0 23Q2 23 2 20.7V2Q2-1.9-1.5-1.9Q-4.4-1.9-4.4 2V21Q-4.4 25.4.28 25.4Q5 25.4 5 20V.4Q5-5.2-.5-5.2Q-5.5-5.2-5.5.4V4" fill="none" stroke={url(id+'brass')} strokeWidth="1.48" strokeLinecap="round"/>
  </g>
}
export function Pencil({id}:{id:string}){
  return <g transform="rotate(17)">
    <rect x="1.1" y="4" width="6" height="76" rx="2" fill="#36322e" opacity=".25"/>
    <path d="M-3 71L-.3 82L3 71Z" fill="#d5a673"/>
    <path d="M-3 71L-.3 82L.7 70Z" fill="#f8d4a4"/>
    <path d="M-1.4 78L-.3 82L.8 78Z" fill="#20372d"/>
    <rect x="-3" y="4" width="6" height="67" fill={url(id+'brass')}/>
    <path d="M-2.3 10V70M1.2 10V70" stroke="#ffdea1" strokeWidth=".47"/>
    <rect x="-3.2" y="3" width="6.4" height="7" fill={url(id+'silver')}/>
    <rect x="-3" y="-3.2" width="6" height="7.7" rx="1.2" fill={url(id+'red')}/>
    <path d="M-3.25 4.6H3.25M-3.25 6.5H3.25M-3.25 8.8H3.25" stroke="#4a4f3f" strokeWidth=".6"/>
  </g>
}
