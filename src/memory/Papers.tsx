import {SteelClip,Pencil,url,count} from './materials.tsx'
import type {Chapter} from '../../shared/memory.ts'

export function JournalBook({id,chapter}:{id:string,chapter:Pick<Chapter,'value'>}){
  return <g transform="matrix(1 -.076 -.08 .876 45 14)">
    <rect x="0" y="4" width="84" height="109" rx="4" fill="#29483e"/>
    <rect x="0" width="84" height="108" rx="4" fill={url(id+'book')} stroke="#1f564a" strokeWidth=".95"/>
    {count(4).map(n=><g key={n} transform={'translate('+(.5*n)+' '+(-1.04*n)+')'}>
      <rect x="4" y="6" width="75" height="100" rx="2" fill={url(id+'paper')} stroke="#9b967c" strokeWidth=".53"/>
      <path d="M5 104v-96" fill="none" stroke="#fffbea" strokeWidth=".69"/>
    </g>)}
    <rect x="6" y="3.1" width="75" height="100" rx="1.9" fill={url(id+'woven')} opacity=".32"/>
    <path d="M18 5V102" stroke="#d2ae7c" strokeWidth=".8" opacity=".8"/>
    <path d="M23 14H72" stroke="#b1bca0" strokeWidth=".85"/>
    <path d="M23 11H29M31 11H44" stroke="#ad7140" strokeWidth="1.77"/>
    {count(9).map(n=><g key={n} transform={`translate(0 ${42+n*6.2})`}>
      <path d="M19 0H77" stroke="#c3caae" strokeWidth=".78"/>
      {n<6&&<><rect x="23" y="-4.15" width="2.6" height="2.6" fill="none" stroke="#70886d" strokeWidth=".57"/>
        {n!==4&&<path d="M23 -3l1.5 1.4 3.5 -4" fill="none" stroke="#438366" strokeWidth=".97"/>}
        <path d={`M30 -3h${13+n*1.34}m2 0h${6+n*1.79}`} stroke="#648077" strokeWidth="1.28"/></>}
    </g>)}
    <text x="23" y="34" textLength={chapter.value.length>4?51:undefined} lengthAdjust="spacingAndGlyphs" fontSize="16.2" fill="#285749" fontWeight="710" fontFamily="Georgia,serif">{chapter.value.slice(0,8)}</text>
    <path d="M49 90Q57 79 53 88C49 93 67 77 59 87C53 98 70 82 68 87Q68 91 75 83M56 91L75 89" fill="none" stroke="#2c625d" strokeWidth="1.2" opacity=".67"/>
    <path d="M69 103L81 90Q77 95 69 103" fill="#908568"/>
    <path d="M69 103Q74 95 71 93Q78 94 81 90Z" fill="#f6edd2" stroke="#d7cbaa" strokeWidth=".39"/>
    {count(10).map(n=><g key={n} transform={'translate(6 '+(10+n*9.34)+')'}>
      <circle cx="5.2" r="2.3" fill="#59432e"/><circle cx="4.5" cy="1.05" r="1.91" fill="#331a0a" opacity=".61"/>
      <path d="M5 1C3 -3 -3.2 -4 -7 0Q-11 4-3 5" fill="none" stroke="#402e1e" strokeLinecap="round" strokeWidth="2.3"/>
      <path d="M5 0C3 -4 -4 -4.6 -7 0Q-10 3-4 4" fill="none" stroke={url(id+'brass')} strokeLinecap="round" strokeWidth="1.93"/>
    </g>)}
    <g transform="translate(82 19)"><Pencil id={id}/></g>
  </g>
}

export function Voucher({id,chapter}:{id:string,chapter:Chapter}){
  const purchase=chapter.kind==='invoice'
  const done=chapter.action?.status==='done'
  const seal=purchase?(done?'已核':'待核'):'已记'
  const col=purchase&&done?'#ac4328':'#315f51'
  return <g transform="matrix(.987 .084 -.098 .91 38 7)">
    <rect x="-3" y="11" width="94" height="96" rx="3.8" fill="#13473c" transform="rotate(-14 46 50)"/>
    <rect x="-3" y="7" width="94" height="96" rx="3.6" fill={url(id+'book')} transform="rotate(-14 46 50)"/>
    <rect x="-3" y="7" width="94" height="96" rx="3.6" fill={url(id+'woven')} opacity=".49" transform="rotate(-14 46 50)"/>
    <rect x="0" y="9" width="90" height="96" rx="3.5" stroke="#e3c58d" strokeWidth=".7" fill="none" transform="rotate(-14 46 50)"/>
    <path d="M-7 4L69 2L75 9L73 98L-3 100Z" fill={url(id+'starch')} transform="rotate(-10 45 55)"/>
    {[5,2,0].map(i=><path key={i} transform={`translate(${i*.38} ${i*.7})`} d="M6 1H84V100L81 98L78 100L75 98L72 100L69 98L66 100L63 98L60 100L57 98L54 100L51 98L48 100L45 98L42 100L39 98L36 100L33 98L30 100L27 98L24 100L21 98L18 100L15 98L12 100L9 98L6 100Z" fill={url(id+'paper')} stroke={i?'#baae90':'#d8c8a4'} strokeWidth=".5"/>)}
    <rect width="78" height="95" x="6" y="1" fill={url(id+'woven')} opacity=".39"/>
    <text x="45" y="14" fill="#42675b" fontSize="8.2" textAnchor="middle" letterSpacing="2.1" fontWeight="800">{purchase?'采购记录':'资料摘录'}</text>
    <path d="M13 19H77M13 21H77M13 43H77M13 55H77M13 63H77M13 71H77M13 79H77M13 50V79H77V50ZM31 50V79M57 50V79" fill="none" stroke="#97ac8e" strokeWidth=".65"/>
    <text x="44" y="37" fontSize="15.3" textAnchor="middle" fill="#254e46" fontWeight="690">{chapter.value.slice(0,9)}</text>
    {count(4).map(i=><path key={i} d={`M17 ${53+7.65*i}h${10-i}m${8+i} 0h${12+i}m${16-i} 0h${11-i}`} stroke="#769180" strokeWidth="1.5"/>)}
    {count(24).map(i=><rect key={i} x={13+i*1.44} y="85" width={i%3===0?1.15:.61} height={i%2===0?7.22:6.28} fill="#4a6155"/>)}
    <g transform="translate(64 77) rotate(-17)" className="ticket-print">
      <rect width="35" height="22" x="-17.5" y="-11" rx="2.6" fill="#fff1dc" fillOpacity=".81" stroke={col} strokeWidth="1.7"/>
      <rect width="30.8" height="18" x="-15.4" y="-9" rx=".9" fill="none" stroke={col} strokeWidth=".54"/>
      <text x="0" y="4.1" fill={col} fontWeight="800" fontSize="11.9" textAnchor="middle" letterSpacing="1.2">{seal}</text>
    </g>
    <g transform="translate(18 3)"><SteelClip id={id}/></g>
  </g>
}
