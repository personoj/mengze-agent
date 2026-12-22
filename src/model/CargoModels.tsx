import {memo,useId} from 'react'
import type {Industry} from '../../shared/types.ts'

export type Finish='textile'|'metal'|'frozen'|'parcel'|'printed'
export function goods(s:Industry):Finish{
  const text=s.name+s.line
  if(/冷库|冷链|冷冻|低温|生鲜|预冷|冰鲜/.test(text))return 'frozen'
  if(/包装|软印|制袋|印刷|卷材|卷纸|复合膜/.test(text))return 'printed'
  if(/纺织|服装|成衣|裁剪|裁缝|裁切布|针织|纱线|织布|印染|缝制|面料|毛衫|衬衣|织造|家纺|制衣/.test(text))return 'textile'
  if(/机加|精密加工|零部件|汽配|轴|金属|机械|五金|机床|模具|铸件|泵|法兰|轴承|齿轮/.test(text))return 'metal'
  return 'parcel'
}
type Colors=string[]
type Part={id:string,c:Colors}
const url=(name:string)=>'url(#'+name+')'
const indexes=(n:number)=>Array.from({length:n},(_,i)=>i)
function Fade({id,colors,u='1',v='0'}:{id:string,colors:Colors,u?:string,v?:string}){
 return <linearGradient id={id} x2={u} y2={v}>{colors.map((color,i)=><stop key={i} offset={i/(colors.length-1)} stopColor={color}/>)}</linearGradient>
}
export function Bobbin({id,c}:Part){
 const side='M-13 8C-14 19-19.4 57-19 68C-18 79 19.3 79 19 68C19.4 57 14 23 13 8Z'
 return <g>
   <Fade id={id+'paper'} colors={['#765332','#e4be80','#ffe1a5','#b78853','#87623f','#d8ac71']}/>
   <Fade id={id+'silk'} colors={[c[0],c[1],c[2],c[5],c[2],c[7],c[1],c[4],c[0],c[3]]}/>
   <clipPath id={id+'threads'}><path d={side}/></clipPath>
   <ellipse cy="70" rx="17.8" ry="7" fill="#3b2f21" opacity=".82"/>
   <path d="M-16 68V70Q-12 80 0 78Q15 79 16 70V67Z" fill={url(id+'paper')}/>
   <path d={side} fill={url(id+'silk')} stroke={c[4]} strokeWidth=".6"/>
   <g clipPath={url(id+'threads')} fill="none">
     {indexes(46).map(i=><path key={i} d={`M-22 ${1+i*1.51}q21 ${15+.68*Math.cos(i*1.3)} 44 ${-.44+Math.cos(i*1.44)}`} stroke={i%3===0?c[6]:c[4]} strokeWidth={i%3?.57:.84} opacity={i%3?.52:.69}/>)}
     {[-1,1].map(f=><path key={f} d={indexes(13).map(i=>`M-20 ${i*7-12}q18 ${10+15*f} 40 ${30*f}`).join('')} stroke={c[6]} strokeWidth=".48" opacity=".43"/>)}
     <path d="M-6 10L-11 72M-4 10L-9 72" stroke="#fffbe9" strokeWidth="1.6" opacity=".25"/>
     <path d="M10 9L14 74" stroke={c[0]} strokeWidth="2.4" opacity=".22"/>
     <path d="M-21 61Q-2 75 21 61" stroke={c[0]} strokeWidth="2.7" opacity=".72"/>
     <path d="M-21 60.1Q-2 74 21 60.1" stroke={c[6]} strokeWidth="1.15"/>
   </g>
   <ellipse cy="8" rx="13.25" ry="5.2" fill={c[5]} stroke={c[4]} strokeWidth=".45"/>
   {[12,10.6,9,7.8].map(r=><ellipse cy="8" key={r} rx={r} ry={r*.37} fill="none" stroke={c[1]} strokeWidth=".5"/>)}
   <path d="M-6.6 8V-4H6.6V8Q0 13-6.6 8Z" fill={url(id+'paper')} stroke="#ad7e42" strokeWidth=".46"/>
   <ellipse cy="-4" rx="6.8" ry="2.7" fill="#514331" stroke="#f5deac" strokeWidth="1.28"/>
   <path d="M-6.3 4Q0 8 6.3 4" fill="none" stroke="#774733" strokeWidth="1.1"/>
   <path d="M-15 40Q-3 47 12 37L13.5 48Q1 56-16 52Z" fill="#ffedbf" stroke="#b98d55" strokeWidth=".34"/>
   <path d="M-15.4 42Q0 48 11.8 38.9M-15 50.5Q-1 54 13 46" stroke="#a16a3c" strokeWidth=".7" fill="none"/>
   <g fill={c[4]}><path d="M-6.5 48L-3 44.8L.65 48L-3 51Z"/><rect x="3" y="46" width="6.6" height="1.65" rx=".5" transform="rotate(-16 3 46)"/></g>
   <path d="M9 24Q4 26 7 35Q12 51 4 62" stroke="#172725" strokeWidth="1.3" opacity=".43" fill="none"/>
   <path d="M8.5 23Q3.3 26 6.4 34Q11.4 50 3 62" stroke={c[6]} strokeWidth=".68" fill="none"/>
 </g>
}

// Machined ring. The counterbores sit at equal angles on the projected pitch
// circle. The light on the edge follows the metal and stays separate from paint.
export function Flanges({id,c}:Part){
 return <g>
   <Fade id={id+'rim'} colors={[c[0],c[4],c[7],c[5],c[6],c[5],c[3],c[7],c[1],c[4],c[0],c[3],c[5],c[4]]}/>
   <Fade id={id+'disc'} colors={[c[1],c[6],c[2],c[5],c[6],c[3]]} u=".62" v=".89"/>
   <Fade id={id+'bore'} colors={[c[4],c[0],'#233c3b','#112224',c[1]]}/>
   <g id={id+'flange'}>
     <path d="M-19 0H19V10.1A19 8 0 0 1-19 10.1Z" fill={url(id+'rim')} stroke={c[0]} strokeWidth=".68"/>
     <path d="M-19 8.6A19 8 0 0 0 19 8.6" fill="none" stroke="#fef5d6" opacity=".78" strokeWidth=".7"/>
     <path d="M-19 3.8A19 8 0 0 0 19 3.8" fill="none" stroke={c[0]} strokeWidth="1.52"/>
     <path d="M-19 4.7A19 8 0 0 0 19 4.7" fill="none" stroke={c[6]} strokeWidth=".45"/>
     <path d="M-13 9.3L-12 14.4M-8 11.8L-7.8 15.6M14 8.3V13.2" stroke={c[0]} strokeWidth=".7"/>
     <ellipse rx="19" ry="8" fill={url(id+'disc')} stroke={c[4]} strokeWidth=".75"/>
     {[18.1,16.6,10.9,9.6].map((r,i)=><ellipse key={r} rx={r} ry={r*.416} fill="none" stroke={i%2?c[1]:'#fff8da'} strokeWidth=".58"/>)}
     {indexes(8).map(i=>{
       const angle=(2*i+1)*Math.PI/8
       return <g key={i} transform={`translate(${13.67*Math.cos(angle)} ${5.52*Math.sin(angle)})`}>
         <ellipse cy=".28" rx="2.06" ry=".97" fill="#fff9de"/><ellipse rx="1.82" ry=".92" fill={c[0]}/><ellipse cy="-.24" rx="1.21" ry=".52" fill="#1a2e30"/>
       </g>
     })}
     <ellipse rx="8.38" ry="3.83" fill={url(id+'bore')} stroke={c[6]} strokeWidth=".79"/>
     <path d="M-6 1.5q6 -4 12 0" fill="none" stroke="#b8ddd3" opacity=".47" strokeWidth=".55"/>
     <path d="M-6.4 13.8v1.6m1.4-1.3v2m1.5-2.2v2.4m2-2.3v1.9" stroke={c[0]} strokeWidth=".55"/>
   </g>
   {[59,40,21,2].map(y=><use key={y} href={'#'+id+'flange'} y={y}/>)}
 </g>
}


export function Cases({id,c,cold}:{id:string,c:Colors,cold:boolean}){
  return <g>
    <Fade id={id+'front'} colors={[c[1],c[2],c[3],c[1],c[4]]} u=".68" v=".95"/>
    <Fade id={id+'side'} colors={[c[1],c[4],c[0]]}/>
    <Fade id={id+'lip'} colors={[c[3],c[6],c[5],c[2]]}/>
    <g id={id+'box'} strokeLinejoin="round">
      <path d="M-20 5L-13 -3H20L14 5Z" fill={c[5]} stroke={c[4]} strokeWidth=".58"/>
      <path d="M-18 4L-12 -1.9H18L13 4ZM-10 2.4H12" fill="none" stroke={c[6]} strokeWidth=".65"/>
      <path d="M14 5L20 -3V30L14 36Z" fill={url(id+'side')} stroke={c[0]} strokeWidth=".6"/>
      <path d="M-20 5H14V36H-20Z" fill={url(id+'front')} stroke={c[0]} strokeWidth=".66"/>
      <path d="M-18.4 6H12.5V33.8H-18.4Z" stroke={c[5]} fill="none" strokeWidth=".73"/>
      <path d="M-18 7V31M-16.4 9V29.7M10.8 9V29.7" fill="none" stroke={c[0]} opacity=".57" strokeWidth="1"/>
      <path d="M-14.9 8.6H9.8V30.8H-14.9Z" fill="none" stroke={c[1]} strokeWidth=".91"/>
      {[0,1,2].map(i=><path key={i} d={`M${15+i*1.75} ${6-i*2}v24`} stroke={c[5]} opacity=".49" strokeWidth=".8"/>)}
      <path d="M-20 6H14L20 -2M-20 31.8H14L20 26" stroke={c[0]} strokeWidth="1.6" fill="none"/>
      <path d="M-20 4.9H14L20 -3M-20 32H14L20 26" stroke={url(id+'lip')} strokeWidth="1.42" fill="none"/>
      {[-19,10].flatMap(x=>[5,31.5].map(y=><g key={x+'/'+y} transform={`translate(${x} ${y})`}>
        <rect width="3.8" height="3.9" rx=".65" fill={c[0]}/>
        <path d="M.3 .45H3.5M.5 1V3" stroke="#d7e6d7" fill="none" strokeWidth=".63"/><circle cx="2" cy="2.34" r=".67" fill="#b2a582"/>
      </g>))}
      <rect x="-14" y="10" width="8" height="4.4" rx=".45" fill="#faefd3"/>
      <path d="M-13 11.1H-8M-13 13H-10" stroke={c[4]} strokeWidth=".76"/>
      <rect x="-13.7" y="23.9" width="8.2" height="4.4" rx=".6" fill={c[0]}/>
      <path d="M-13 25H-6M-13 26.8h7" stroke="#ccdfd4" strokeWidth=".79"/>
      <path d="M-5.5 5L.5 -3H3L-3 5V11H-5.5Z" fill="#e4b66b"/>
      <g transform="translate(2.25 20.3)" stroke={c[6]} strokeWidth="1.05" strokeLinecap="round" fill="none">
        {cold?indexes(6).map(i=><path key={i} transform={`rotate(${i*60})`} d="M0 0V-7.7M-2.4 -5.74L0 -3.45L2.4 -5.74"/>):<path d="M-5 6H5M-3 3V-5L-5 -3M-3 -5L-1 -3M3 3V-5L1 -3M3 -5L5 -3"/>}
      </g>
      <path d="M-18.2 35.8H12.3" stroke="#0b2723" strokeWidth="1.4"/>
      <path d="M-14 34H-8M3 34H8" stroke={c[4]} strokeWidth="2.45"/>
    </g>
    <use href={'#'+id+'box'} y="39"/>
    <use href={'#'+id+'box'} y="-2"/>
  </g>
}



const threadColors=[
 ['#0d433c','#28715f','#439b86','#28796a','#155345','#9ac8b6','#e5f4d8','#2a776d'],
 ['#905124','#bf7d32','#efba66','#dda24b','#af6b2d','#f2d199','#fff7d6','#ce974d'],
 ['#324e63','#467d93','#78aec8','#598fa7','#204961','#9bbfc7','#edf6ff','#5899ac'],
 ['#754637','#a6654f','#c57c62','#c9846b','#965545','#edbea4','#fff0cf','#bc795f'],
 ['#45785e','#628354','#97b072','#728e5f','#426940','#c7d59f','#fcf4cd','#a5be84']
]
export function CottonShirt({id,variant=0}:{id:string,variant?:number}){
  const c=threadColors[(variant+threadColors.length)%threadColors.length]
  return <g transform="rotate(-4 36 40)">
    <Fade id={id+'twill'} colors={[c[4],c[3],c[2],c[3],c[1]]} u=".95" v=".28"/>
    <Fade id={id+'trim'} colors={[c[1],c[6],c[5]]} u=".33" v=".89"/>
    <pattern id={id+'pique'} width="4.65" height="5" patternUnits="userSpaceOnUse">
      <path d="M1.2 0V5M3 0V5" stroke={c[6]} strokeWidth=".46" opacity=".41"/>
      {variant%2!==0&&<path d="M0 1H5" stroke={c[5]} strokeWidth=".78" opacity=".48"/>}
    </pattern>
    <path d="M8 16L26 6H46L64 16L64 71Q46 78 8 73Z" fill={c[0]} stroke={c[0]} strokeWidth=".8"/>
    <path d="M8 17Q8 14 13 13L26 6H46L60 13Q64 14 64 18V68Q57 75 8 70Z" fill={url(id+'twill')} stroke={c[4]} strokeWidth=".6"/>
    <path d="M9 16L28 7H43L63 16V67Q52 72 10 70Z" fill={url(id+'pique')}/>
    <path d="M8 57Q31 62 63 55M9 69Q28 72 63 66" fill="none" stroke={c[6]} strokeDasharray="1.6 1.2" strokeWidth=".73" opacity=".79"/>
    <path d="M11 17L10 55M60 17L62 52" fill="none" stroke={c[5]} strokeWidth="1.1"/>
    <path d="M31 15H40V71H31Z" fill={c[1]} stroke={c[4]} strokeWidth=".78"/>
    <path d="M32 16V70" stroke={c[5]} strokeWidth=".84"/>
    {[30,47,63].map(y=><g key={y} transform={`translate(35.9 ${y})`}>
      <circle cy="1" r="2.8" fill={c[0]}/><circle r="2.35" stroke="#c09c61" fill="#fff3cd" strokeWidth=".54"/>
      <path d="M-1 0H1" stroke="#805d39" strokeWidth=".95"/>
    </g>)}
    <path d="M44 32H59V45L51 49L44 45Z" fill={c[1]} stroke={c[0]} strokeWidth=".74"/>
    <path d="M45.2 32.4V44L51 47L58 44V32.2Z" stroke={c[5]} strokeDasharray="1.25 1" fill="none" strokeWidth=".74"/>
    <path d="M44 32H59" stroke={c[6]} strokeWidth="1.3"/>
    <path d="M24 8Q28 1.6 47 7L46 14L36 24L25 14Z" fill={c[0]} stroke={c[5]} strokeWidth="1.3"/>
    <path d="M24 7L20 17L26 29L35 20Z M47 7L52 19L45 29L36 20Z" fill={url(id+'trim')} stroke={c[4]} strokeWidth=".8"/>
    <rect x="30" y="9.5" width="11.6" height="4.5" fill="#ffe7b4" rx=".6"/>
    <path d="M32 11.5H39" stroke="#a47b48" strokeWidth="1.34"/>
    <path d="M12 56L64 54V61L12 63Z" fill="#e9d4a4" opacity=".95"/>
    <path d="M13 59L64 57" stroke="#a27549" strokeWidth=".87"/>
    <rect x="46" y="52.5" width="13.2" height="10.3" rx="1.6" fill="#fdfbf0" stroke="#b69c64" strokeWidth=".88"/>
    <path d="M49 55H55M49 58H57M49 60H52" stroke="#a6733e" strokeWidth="1.02"/>
  </g>
}



const colorSeed=(text:string)=>[...text].reduce((n,ch)=>(Math.imul(n,37)^ch.codePointAt(0)!)>>>0,171)
function Scissors({id}:{id:string}){
 return <g transform="translate(83 100) rotate(6)">
   <Fade id={id+'blade'} u=".1" v=".95" colors={['#173c38','#d8e9e7','#fff5db','#77989a','#2b494a']}/>
   <Fade id={id+'handle'} u=".11" v=".98" colors={['#744825','#ffda80','#aa702e','#ebc16d','#7f5025']}/>
   <g transform="translate(2 3)" opacity=".58" fill="#292f1f"><path d="M-65 -1L-7 -9L31 -19L37 -9L-5 2L-65 4Z"/><ellipse cx="29" cy="-14" rx="17" ry="11"/><ellipse cx="32" cy="2" rx="16" ry="9"/></g>
   {[0,1].map(i=><g key={i} transform={i?'rotate(-18) translate(0 1.4)':'rotate(1)'}>
     <path d="M-68 -3C-55 3 -22 4 15 4V-3Z" fill={url(id+'blade')} stroke="#394f4f" strokeWidth=".63"/>
     <path d="M13 0L18 -1" stroke="#754323" strokeWidth="8"/>
     <ellipse cx="31" cy="-2" rx={i?14:16} ry={i?7.5:7} fill="none" stroke="#77502e" strokeWidth="6.7"/>
     <ellipse cx="31" cy="-2.5" rx={i?14:16} ry={i?7.5:7} fill="none" stroke={url(id+'handle')} strokeWidth="5.35"/>
   </g>)}
   <circle r="4.1" fill={url(id+'handle')} stroke="#775126"/><path d="M-2 1L2 -1" stroke="#6b492e" strokeWidth="1.5"/>
 </g>
}
// Custom industries have no stock illustration. Assemble one from the same
// physical objects as the order shelf and inspection stamp, keyed by the sector.
export const TradeArt=memo(function TradeArt({s}:{s:Industry}){
 const id='t'+useId().replace(/\W/g,''),model=goods(s),seed=colorSeed(s.name+s.process)
 return <svg className="trade-art" aria-hidden="true" viewBox="0 0 156 128">
   <defs>
     <radialGradient id={id+'floor'}><stop stopColor="#1a332e" stopOpacity=".68"/><stop offset="1" stopColor="#143930" stopOpacity="0"/></radialGradient>
     <Fade id={id+'boxwood'} colors={['#a96a33','#f8dc99','#f4ca83','#a56934']}/>
   </defs>
   <ellipse cx="78" cy="104" rx="78" ry="17" fill={url(id+'floor')}/>
   {model==='textile'?<>
     <g transform="matrix(.97 -.09 .12 .83 21 38)">
       {[25,17,9,1].map((y,i)=><g key={y} transform={`translate(${.5*i} ${y})`}>
         <rect x="1" y="9" width="109" height="53" rx="7" fill={['#185c50','#ad672d','#729e93','#e8d7aa'][i]} stroke="#6d5d3b"/>
         <path d="M6 57H105" stroke="#fff5d1" strokeDasharray="2.4 2" strokeWidth=".92" opacity=".81"/>
       </g>)}
     </g>
     {[[103,15,.9,2],[126,31,.83,0],[92,33,.89,1]].map(([x,y,k,i])=><g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
       <ellipse cx="1" cy="73" rx="27" ry="9" fill={url(id+'floor')}/>
       <Bobbin id={id+'y'+i} c={threadColors[(seed+i)%5]}/>
     </g>)}
     <g transform="translate(5 0) rotate(-7 48 44) scale(1.28 1.15)"><CottonShirt id={id+'s'} variant={seed%5}/></g>
     <Scissors id={id}/>
   </>:<>
     <path d="M4 91L40 72H149L115 96H4Z" fill="#dfbd88"/>
     <path d="M4 91H114V103H4ZM114 91L149 72V84L114 103Z" fill="#6c4528"/>
     <path d="M4 91H114V95H4ZM4 99H114V104H4Z" fill={url(id+'boxwood')}/>
     <path d="M46 94H53V102H46ZM91 94H99V102H91Z" fill="#b37b43"/>
     {[[118,32,.72],[77,10,1],[28,23,.95],[69,40,.75]].map(([x,y,k],i)=>{
       const c=threadColors[(i+seed)%5],u=id+i
       return <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
         <ellipse cx="2" cy="75" rx="29" ry="11" fill={url(id+'floor')}/>
         {model==='metal'?<Flanges id={u} c={c}/>:model==='printed'?<Bobbin id={u} c={c}/>:<Cases id={u} c={c} cold={model==='frozen'}/>}
       </g>
     })}
   </>}
 </svg>
})
