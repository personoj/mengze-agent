import { useId } from 'react'
const themes=[
  ['#9c6228','#e7a34a','#f3c67a','#edb258','#9c6426','#ffefbc','#fff9de'],
  ['#0e584e','#258577','#389e85','#268779','#105247','#f7dc91','#ffe9ba'],
  ['#b8c1a9','#eeeada','#fff9e8','#f4efd9','#cfccb2','#db7856','#438d77'],
  ['#356478','#5096b1','#88bacc','#6ca9c2','#306079','#ecefeb','#cadfe8']
]
export function PackageArt({index=0,active=true,size=43,className=''}:{index?:number,active?:boolean,size?:number,className?:string}){
  const ix=Math.abs(index)%4
  const c=themes[ix]
  const uid=useId().replace(/[^a-zA-Z0-9]/g,'')+'bag'
  return <svg className={'bag-art '+className} width={size} height={size*1.14} viewBox="0 0 70 80" fill="none" aria-hidden="true" opacity={active?1:.65}>
    <defs>
      <linearGradient id={uid} x1="0" x2="1" y1=".4" y2=".5">
        {[0,.16,.32,.8,1].map((v,i)=><stop key={i} offset={v} stopColor={c[i]}/>)}
      </linearGradient>
      <linearGradient id={uid+'crease'} x1=".5" x2=".5" y1="0" y2="1">
        <stop stopColor="#fff" stopOpacity=".6"/><stop offset=".08" stopColor="#fff" stopOpacity="0"/><stop offset=".25" stopColor="#fff" stopOpacity=".2"/><stop offset=".44" stopColor="#fff" stopOpacity="0"/><stop offset=".87" stopOpacity=".04" stopColor="#633d1d"/><stop offset="1" stopColor="#392b15" stopOpacity=".24"/>
      </linearGradient>
      <radialGradient id={uid+'shade'}><stop stopColor="#262e205e"/><stop offset="1" stopColor="#203e3000"/></radialGradient>
      <clipPath id={uid+'mask'}><path d="M12 7Q11 5 14 5L55 5Q58 5 57 8L56 16L61 65Q63 73 54 74Q35 77 16 74Q6 73 8 65L13 16Z"/></clipPath>
    </defs>
    <ellipse cx="35" cy="74" rx="34" ry="6" fill={'url(#'+uid+'shade)'}/>
    <g clipPath={'url(#'+uid+'mask)'}>
      <rect x="5" y="3" width="59" height="73" fill={'url(#'+uid+')'}/>
      <path d="M10 10H58M11 13H57M10 17H59" stroke={c[0]} strokeWidth=".9" opacity=".56"/>
      <path d="M11 12H58M11 16H59" stroke="#fff" strokeWidth=".7" opacity=".65"/>
      <path d="M3 58Q20 68 36 61T63 56V78H3Z" fill={c[0]} opacity=".3"/>
      {ix===2?<g>
        <path d="M30 70Q26 60 31 50M43 71Q41 55 45 42" stroke={c[6]} strokeWidth="1.5"/>
        <path d="M33 50Q21 51 20 40Q27 39 33 47Q38 39 47 40Q44 52 33 50" fill="#e28b6d"/>
        <path d="M33 47Q21 41 24 32Q32 34 33 40Q36 33 43 31Q44 41 33 47" fill="#e9a58c"/>
        <path d="M33 45Q25 36 33 26Q40 35 33 45" fill="#d7775f"/>
        <ellipse cx="48" cy="56" rx="15" ry="6.5" transform="rotate(-16 48 56)" fill="#519780"/>
        <path d="M33 63Q13 50 -1 65Q18 76 33 63M30 71Q45 66 68 65V77H29Z" fill="#216b5c"/>
        <path d="M57 52L45 57L57 56M11 62L23 63M44 66L52 61" stroke="#f4d995" strokeWidth=".8"/>
      </g>:ix===3?<g stroke={c[6]} strokeWidth="2">{[0,60,120,180,240,300].map(v=><path key={v} transform={'rotate('+v+' 35 41)'} d="M35 41V23M30 29L35 33L40 29"/>)}</g>:<g>
        <circle cx="39" cy="33" r="11" fill={c[6]} opacity=".28"/>
        <path d="M21 74Q20 39 44 24" stroke={c[6]} strokeWidth="1.7"/>
        {[0,1,2,3,4].map(v=><g key={v} transform={`translate(${23+v*2.3+v*v*.48} ${57-v*7}) rotate(${v*6})`}>
          <path d="M0 0Q-1-10 -10-11Q-9-3 0 0M.5 0Q9 2 13-5Q5-7 .5 0" fill={v%2?c[6]:c[5]}/>
        </g>)}
        <path d="M18 72Q12 66 12 51Q20 55 18 72M25 71Q34 48 54 45Q44 52 34 67" fill={c[5]} opacity=".8"/>
        <path d="M8 69Q16 57 28 62Q43 66 61 55M10 71Q24 62 39 65Q55 64 63 58" stroke={c[5]} strokeWidth="1.3"/>
      </g>}
      <rect x="6" y="5" width="57" height="70" fill={'url(#'+uid+'crease)'}/>
      <path d="M15 17L12 66L19 69M54 17L57 66L49 69" stroke="#fff" opacity=".25" strokeWidth="1.4"/>
      <path d="M15 64L9 72M55 64L61 72" stroke={c[0]} opacity=".6" strokeWidth="1.2"/>
      <path d="M12 70Q34 75 57 70" stroke={c[0]} strokeWidth="1.2" opacity=".6"/>
    </g>
  </svg>
}
