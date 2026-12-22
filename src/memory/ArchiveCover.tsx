import {memo,useId} from 'react'
import {Material,url,count} from './materials.tsx'
import './archive.css'

const tones=[
 ['#0a362f','#146253','#267b66','#8ac0a0','#f7d498'],
 ['#102f3d','#245d68','#458291','#8cc6be','#f4d494'],
 ['#3d2a22','#824631','#a56645','#deb070','#f5d89e'],
 ['#242f43','#304659','#506582','#9db6c7','#f1d994'],
 ['#273824','#435a33','#6f8953','#b3c896','#f5dbab']
]
const hash=(s:string)=>[...s].reduce((v,k)=>Math.imul(v^k.codePointAt(0)!,43)>>>0,8823)
const bookColor=(key:string,demo:boolean)=>tones[demo?0:1+hash(key)%4]
const bound=(word:string,n:number)=>[...word].length<=n?word:[...word].slice(0,n-1).join('')+'…'

export const ArchiveCover=memo(function ArchiveCover({area,demo=false,tags=1,marks=0,small=false}:{area:string,demo?:boolean,tags?:number,marks?:number,small?:boolean}){
 const id='ledger'+useId().replace(/\W/g,''),c=bookColor(area,demo),num=hash(area)
 const res=(s:string)=>url(id+s)
 const title=[...bound(area.trim()||'地方档案',6)]
 const h=title.length>4?13.1:15.65
 const sheet=3+Math.min(7,Math.floor(marks/6))
 const hill=(j:number)=>{
   const points=count(34).map(i=>{
     const x=i*4.1-5,y=92+13*j+10*Math.sin((x+num%35+13*j)*.07)+5*Math.cos(x*.18+j+num%7)+2*Math.sin((x+num%20)*.27)
     return x.toFixed(1)+' '+y.toFixed(1)
   })
   return 'M'+points.join('L')+'V161H-8Z'
 }
 return <svg viewBox="0 0 175 208" className="archive-cover" aria-hidden="true">
   <Material id={id}/>
   <defs>
     <linearGradient id={id+'ink'} x1=".07" y1=".1" x2=".87" y2=".76">
       {[c[1],c[2],c[1],c[0]].map((v,i)=><stop key={i} offset={[0,.26,.64,1][i]} stopColor={v}/>)}
     </linearGradient>
     <linearGradient id={id+'leaf'} x1="0" y1="0" x2=".95" y2=".4">
       {['#967946','#ecd6a4','#fff2d6','#e8cd97'].map((v,i)=><stop key={i} offset={i/3} stopColor={v}/>)}
     </linearGradient>
     <linearGradient id={id+'sun'} x2=".08" y2="1"><stop stopColor="#fff7bf"/><stop offset=".64" stopColor="#f3bf68"/><stop offset="1" stopColor="#ac733c"/></linearGradient>
     <clipPath id={id+'margin'}><rect x="16" y="6" width="96" height="142" rx="1"/></clipPath>
   </defs>
   <g transform="translate(18 26) matrix(1 -.134 .088 .97 0 0)">
     <rect x="4" y={sheet+8} width="122" height="158" rx="6" fill="#0f231f" opacity=".14"/>
     <rect x="3" y={sheet+5} width="120" height="157" rx="4" fill={c[0]} stroke={c[0]} strokeWidth="1.5"/>
     <path d={`M2 151L117 151L119.7 1.6L122 ${sheet+7}V${sheet+157}Q119 ${sheet+160} 110 ${sheet+160}H6Z`} fill={res('leaf')} stroke="#ad8751" strokeWidth=".9"/>
     {count(sheet+1).map(i=><path key={i} d={`M6 ${i+157}H118L${121-.21*(sheet-i)} ${i+155}V${i+6}`} stroke={i%2===0?'#efddb4':'#765833'} strokeWidth=".55" opacity=".57" fill="none"/>)}
     <path d={`M13 ${sheet+159}H117Q124 ${sheet+159} 122 ${sheet+153}`} stroke={c[1]} strokeWidth="3.3" fill="none"/>
     {count(Math.min(tags,4)).map(i=><g key={i} transform={`translate(116 ${22+i*22})`}>
        <path d="M0 0H17Q20 0 20 4V13Q20 16 17 16H0Z" fill={['#b24c2b','#bb8b46','#39786b','#5686a2'][i]}/>
        <path d="M0 -2H16Q19 -2 19 1V11Q19 14 16 14H0Z" fill={['#d87243','#f1c575','#63a58b','#7799b8'][i]}/>
        <path d="M5.5 1H17M14 3V10" stroke="#fff0cf" opacity=".8" strokeWidth="1.2"/>
     </g>)}
     <path d={`M37 144H49L52 ${sheet+176}L45 ${sheet+172}L40 ${sheet+177}Z`} fill={res('red')}/>
     <rect x="-.84" y=".9" width="120.9" height="157.5" rx="3" fill={c[0]} stroke={c[0]} strokeWidth="1.55"/>
     <rect width="119" height="156" rx="2.5" fill={res('ink')}/>
     <rect width="119" height="156" rx="2.5" fill={res('woven')} opacity=".72"/>
     <rect x="15" y="5" width="98" height="144" rx="1.5" stroke={c[4]} fill="none" strokeWidth=".56"/>
     <rect x="17" y="7" width="94" height="140" rx=".5" stroke={c[4]} fill="none" opacity=".63" strokeWidth=".35"/>
     <g clipPath={res('margin')}>
       <circle cx="53" cy="61" r="15" fill={res('sun')}/>
       <circle cx="53" cy="61" r="17" fill="none" stroke={c[4]} strokeWidth=".5"/>
       <path d="M23 56H47M27 60H57M38 63H52M54 70H75M27 70H39" fill="none" stroke={c[1]} strokeWidth="1.7"/>
       <path d="M20 55H40M38 59H54M56 74H87M40 76H63M24 74H36" fill="none" stroke={c[4]} strokeWidth=".7"/>
       {count(3).map(j=><g key={j}>
         <path d={hill(j)} fill={[c[3],c[1],c[0]][j]} opacity=".87"/>
         <path d={hill(j)} stroke={c[4]} strokeWidth=".7" fill="none" opacity=".96"/>
       </g>)}
       <path d="M16 118Q32 116 41 119L56 118Q89 117 109 120H121V151H14Z" fill={c[1]}/>
       {count(small?7:21).map(i=><path d={`M10 ${i*1.35+119}q17 ${Math.sin(i*.4)*8+1} 29 0T69 ${119+i*1.31}T99 ${119+i*1.36}T127 ${119+i*1.34}`} key={i} stroke={i%4?c[3]:c[4]} strokeWidth=".64" opacity=".63" fill="none"/>)}
       <path d="M32 131.2H67L62.5 134H39Z M43 130V126H57V130ZM46 125V122H55V125Z" fill={c[4]}/>
       <path d="M65 31Q68 34 74 34Q70 35 68 39Q68 36 65 31M49 45Q54 41 60 43Q56 39 53 41Q51 37 43 38Q48 41 49 45" fill="#fae6ae"/>
       <path d="M44 21Q38 28 32 29Q26 21 17 22Q24 26 31 35Q39 29 44 21" fill="#fcebc0"/>
     </g>
     <path d="M12 0V156" stroke={c[0]} opacity=".84" strokeWidth="2"/>
     <path d="M13.3 0V156" stroke={c[3]} opacity=".86" strokeWidth=".67"/>
     <rect x="78.2" y="13" width="27.2" height="96" fill="black" opacity=".28"/>
     <rect x="77" y="12" width="27" height="95.6" rx=".5" fill={res('paper')}/>
     <rect x="79.1" y="14.2" width="22.8" height="91.2" stroke="#956534" strokeWidth=".73" fill="none"/>
     <rect x="80.7" y="15.7" width="19.6" height="88.1" stroke="#ba965c" opacity=".74" strokeWidth=".46" fill="none"/>
     <text fontFamily="var(--serif)" textAnchor="middle" fontSize={h} fontWeight="760" fill="#164238">
       {title.map((ch,i)=><tspan x="90.3" y={59.4+h*.33+(i-(title.length-1)*.5)*(h+1.5)} key={i}>{ch}</tspan>)}
     </text>
     <g transform="translate(88 112) rotate(-3)">
       <rect width="15" height="14" rx="1" fill="#ac482d" stroke="#e6bb80" strokeWidth=".79"/>
       <path d="M2.5 2V11H6V7H4.2V4H8V11H12V2.2H10V8M6 2H8" fill="none" stroke="#ffe8a8" strokeWidth=".94"/>
     </g>
     <rect width="119" height="156" rx="2.5" fill={res('sheen')} opacity=".38"/>
     {[8,36,78,120,148].map((y,j)=><g key={y}>
       <circle cx="7" cy={y} r="2.47" fill="#132d23" stroke={res('brass')} strokeWidth=".83"/>
       <path d={`M-2 ${y+2}L7 ${y+1}v${[28,42,42,28,0][j]}`} stroke="#583522" strokeWidth="2.1" fill="none"/>
       <path d={`M-1.4 ${y+.1}L6.5 ${y}v${[28,42,42,28,0][j]}`} stroke="#ffe8bb" strokeWidth="1.6" fill="none"/>
       <path d={`M-1.4 ${y-1}L6 ${y-1.2}`} stroke="#d7a354" strokeWidth=".78"/>
     </g>)}
   </g>
 </svg>
})
