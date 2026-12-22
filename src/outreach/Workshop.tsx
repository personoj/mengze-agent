import {count,SteelClip,Pencil,url} from '../memory/materials.tsx'
import type {Visit} from '../../shared/outreach.ts'
import type {Assessment} from '../../shared/analysis.ts'
import {num,pct} from '../../shared/format.ts'

export function OrderPad({id,a,item}:{id:string,a:Assessment,item:Visit}){
  const p=(key:string)=>url(id+key)
  const row=a.rows.find(r=>r.org.id===item.o.id)
  const gross=row?.gross.n
  const open=row?.open.n
  const pending=open==null||row?.missing||row?.estimated
  const figure=pending?gross:open
  const desc=pending?'外协总量':'可转订单'
  const value=figure==null?'待 核':num(figure)
  return <>
    <g transform="translate(48 19) rotate(-9 67 80) skewX(-4)">
      <rect x="0" y="4" width="131" height="157" rx="9" fill="#173933"/>
      <rect x="-1" width="132" height="157" rx="8.5" fill={p('book')} stroke="#184b43" strokeWidth="1.5"/>
      <rect x="2" y="3" width="125" height="151" rx="6.5" stroke="#92c1a795" strokeWidth=".8" fill={p('woven')}/>
      <path d="M5 6Q7 3 12 3H122M3 4V142" stroke="#f8f1c755" strokeWidth=".95" fill="none"/>
      {count(4).map(i=><g key={i} transform={'translate('+(8+i*.68)+' '+(12-i*1.1)+')'}>
        <rect width="112" height="136" rx="2" fill={p('paper')} stroke="#9b9679" strokeWidth=".62"/>
        <path d="M1 134H108" stroke="#fffde6" strokeWidth="1.03"/>
      </g>)}
      <g transform="translate(17 14)" fontFamily="Noto Serif SC Variable,SimSun,serif">
        <text x="50" y="21" fontWeight="700" fontSize="11.4" textAnchor="middle" fill="#1d5048" letterSpacing="1.8">采 购 单</text>
        <path d="M7 25H95M7 27H95" stroke="#418069" strokeWidth=".76"/>
        <text x="7" y="40" fontSize="7.2" fill="#718a70" fontWeight="640">{item.o.name.slice(0,7)}</text>
        <text x="95" y="40" fontSize="6" fill="#616b5e" textAnchor="end">{desc}</text>
        <path d="M7 45H94V74H7ZM7 60H94M35 45V74M58 45V74" stroke="#7c966f" strokeWidth=".53"/>
        {count(2).map(y=><g key={y}>
          <rect x="10" width="20" height="2.1" y={51+15*y} fill="#637c69"/>
          <path d={'M40 '+(52+15*y)+'h14m8 0h13m2 0h10'} stroke="#768c74" strokeWidth="1.88"/>
        </g>)}
        <path d="M9 79H92V105H9Z" fill="#e6ead0"/>
        <text x="50" y="98" fontWeight="710" fontSize={value.length>6?13:20.6} textAnchor="middle" fill="#285548">{value}</text>
        <text x="95" y="96" fontSize="7.4" textAnchor="end" fill="#25594b">{a.s.unit.slice(0,3)}</text>
        <path d="M9 111H92" stroke="#aab291" strokeWidth=".62"/>
        <path d="M12 123L21 115L15 124Q29 114 24 120T37 116M11 125L31 123" fill="none" stroke="#435e4c" strokeWidth="1.32" opacity=".65"/>
        <g transform="translate(69 105) rotate(-14)">
          <rect x="-20" y="3" width="41" height="18" rx="2" fill="#fffdf1bb" stroke={pending?'#b06437':'#277057'} strokeWidth="1.3"/>
          <text y="16" textAnchor="middle" fontWeight="730" fontSize="9" fill={pending?'#a6512b':'#22674d'}>{pending?'待 分 拆':row?.isVerified?'已 核':'口 述'}</text>
        </g>
      </g>
      <rect x="38" y="1" width="54" height="15" rx="4" fill="#193b2e77"/>
      <path d="M42 0H56Q58 -10 65 -10Q74 -10 76 0H91V12H42Z" fill={p('silver')} stroke="#5a655a"/>
      <circle cx="65" cy="-4" r="3" stroke="white" strokeWidth=".6" fill="#4b5c4a"/>
      <rect x="39" y="7" width="55" height="6.4" rx="2.7" fill={p('brass')} stroke="#87512f" strokeWidth=".5"/>
      <path d="M41 9H91" stroke="#fff5dc" strokeWidth=".94"/>
    </g>
    <g transform="translate(193 44) rotate(-8) scale(1.37)"><Pencil id={id}/></g>
    <g transform="translate(194 94) rotate(6) scale(1.09)">
      <use href={'#'+id+(pending?'gold':'cedar')}/>
    </g>
  </>
}

const swatches=[
 ['#efd4a0','#e9ad59','#e37832','#bd4e2b','#923729','#692c1c'],
 ['#c4dcbb','#9dc580','#77a954','#619338','#426d36','#23543c'],
 ['#b0dfd2','#52baa3','#22a58a','#188376','#166b5f','#1d5048'],
 ['#b2d0dc','#69affe','#508ebe','#3876a3','#335777','#1e3b53'],
 ['#f3c7ab','#eea287','#dc735e','#c44c37','#a83f32','#7d332b']
]
export function Palette({id,high}:{id:string,high:boolean}){
  const p=(k:string)=>url(id+k)
  return <>
    <g transform="translate(69 157)">
      {swatches.map((palette,index)=><g key={index} transform={'rotate('+(-8+index*15.8)+')'}>
        <g className="colour-leaf" style={{animationDelay:index*.045+'s'}}>
          <rect x="-20" y="-145" width="43" height="165" rx="4" fill="#6c5739" opacity=".48"/>
          <rect x="-21.2" y="-147" width="42" height="165" rx="4" fill={p('paper')} stroke="#9d8b64" strokeWidth=".64"/>
          {palette.map((col,i)=><g key={i} transform={'translate(-18 '+(-143+21*i)+')'}>
            <rect width="35" height="19.8" rx=".55" fill={col}/>
            <path d="M2 3H9M2 5.5H6M24 17.5H32" stroke="#fffadd" strokeWidth=".78" opacity=".8"/>
          </g>)}
          <path d="M-19 -143V14" stroke="#fffcec" strokeWidth=".81"/>
        </g>
      </g>)}
      <circle cy="1" r="10.4" fill="#45331d42"/>
      <circle r="9" fill={p('brass')} stroke="#5b5533" strokeWidth="1.45"/>
      <circle r="5.2" fill="#745536" stroke="#fff8bd" strokeWidth="1"/>
      <circle r="4.3" fill={p('silver')}/>
      <path d="M-2.9 2L2.8 -2" stroke="#645e45" strokeWidth="1.42"/>
    </g>
    <g transform="translate(182 126)">
      <ellipse cx="3" cy="42" rx="41" ry="14" fill={p('shade')}/>
      <path d="M-31 -7H31V39Q29 47 0 50Q-29 48 -31 40Z" fill={p('silver')} stroke="#526150" strokeWidth=".9"/>
      <path d="M-31 -3Q-3 8 31 -3V36Q22 46 0 46Q-23 46 -31 36Z" fill={p(high?'book':'red')}/>
      <path d="M-30 30Q0 43 30 30M-28 6Q0 15 28 6" fill="none" stroke="#fbe4ab" strokeWidth=".71"/>
      <path d="M-18 12Q0 17 18 12V29Q0 34 -18 29Z" fill="#fff5da"/>
      <text x="0" y="26" fontSize="10.83" fontWeight="700" textAnchor="middle" fill="#715231">水性墨</text>
      <ellipse rx="32" ry="10.1" cy="-6" fill={p('silver')} stroke="#526558" strokeWidth=".9"/>
      <ellipse rx="29" ry="8.62" cy="-6.75" fill="#617462" stroke="#ffffda" strokeWidth=".7"/>
      <ellipse rx="27.98" ry="7.48" cy="-6.03" fill={p(high?'dark':'red')}/>
      <path d="M-24 -7C-15 -11 8 -11 17 -7Q24 -4 8 -3Q-1 -3 -6 -6Q7 -5 9 -6Q2 -8 -19 -5Z" fill="#ffe9c9" opacity=".45"/>
      <path d="M10 -8L27 -61Q29 -64 34 -62Q38 -61 36 -57L18 -6Z" fill={p('fibre')} stroke="#745938" strokeWidth=".81"/>
      <path d="M10 -8L15 -24L23 -21L18 -6Q14 -7 10 -8Z" fill={p(high?'dark':'red')}/>
      <path d="M-27 6L-26 38" stroke="#fff8ec" opacity=".34" strokeWidth="2.5"/>
    </g>
  </>
}
