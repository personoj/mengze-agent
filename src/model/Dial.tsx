import {useId} from 'react'

// A count-independent dial. The brass pointer is the project's first phase,
// the red index and the change of hue are set by the site's actual headroom.
export function Dial({supply,draw,max}:{supply:number,draw:number,max:number}){
  const key=useId().replace(/\W/g,'')+'meter'
  const high=Math.max(1,max,supply/1.12,draw/1.12)
  const stride=10**(Math.floor(Math.log10(high))-1)
  const range=Math.ceil(high*1.16/stride)*stride
  const index=-128+supply/range*256
  const rotation=-128+draw/range*256
  const rad=(angle:number)=>(angle-90)*Math.PI/180
  const at=(r:number,t:number)=>[90+r*Math.cos(rad(t)),88+r*Math.sin(rad(t))]
  const arc=(r:number,t:number,end:number)=>`M${at(r,t)} A${r} ${r} 0 ${end-t>180?1:0} 1 ${at(r,end)}`
  const tint=draw>supply?'#af5026':'#136253'
  const id=(k:string)=>`url(#${key+k})`
  return <svg className="capacity-dial" viewBox="0 0 180 175" fill="none" aria-hidden="true">
    <defs>
      <linearGradient id={key+'metal'} x1=".1" y1=".14" x2=".88" y2=".89">
        {['#bbcfbf','#f9f8eb','#a2b5a8','#5b756d','#98ac9b','#dce3d7','#97a799','#52675f'].map((c,i)=><stop key={i} offset={i/7} stopColor={c}/>)}
      </linearGradient>
      <linearGradient id={key+'gold'}><stop stopColor="#935f24"/><stop offset=".37" stopColor="#fbdb9a"/><stop offset="1" stopColor="#c07d3c"/></linearGradient>
      <radialGradient id={key+'face'} cx=".45" cy=".61" r=".58">
        <stop stopColor="#fffdf4"/><stop offset=".8" stopColor="#f3f1e3"/><stop offset=".934" stopColor="#d9e2d4"/><stop offset="1" stopColor="#879b8f"/>
      </radialGradient>
      <linearGradient id={key+'shine'} x1="0" y1="0" x2="0.31" y2=".76"><stop stopColor="#fff" stopOpacity=".72"/><stop offset="1" stopColor="white" stopOpacity="0"/></linearGradient>
      <radialGradient id={key+'occlusion'}><stop stopColor="#142018" stopOpacity=".55"/><stop offset=".45" stopColor="#153729" stopOpacity=".17"/><stop offset="1" stopColor="#142018" stopOpacity="0"/></radialGradient>
    </defs>
    <ellipse cx="93" cy="161" rx="79" ry="14" fill={id('occlusion')}/>
    <circle cx="90" cy="91" r="76.5" fill="#345549"/>
    <circle cx="90" cy="89" r="76" fill="#729283"/>
    <circle cx="90" cy="86" r="75.5" fill={id('metal')} stroke="#617a6b" strokeWidth="1.11"/>
    <circle cx="90" cy="86" r="72.5" stroke="#fffdf5" strokeOpacity=".72"/>
    <circle cx="90" cy="86" r="68.5" fill="#486458" stroke="#526b5c" strokeWidth="1.8"/>
    <circle cx="90" cy="88" r="66.5" fill={id('face')} stroke="#3b5149" strokeWidth=".92"/>
    <path d={arc(55,-128,128)} stroke="#d7dacc" strokeWidth="8.3"/>
    <path d={arc(55,-128,index)} stroke="#3b9784" strokeWidth="6.8"/>
    <path d={arc(55,index,128)} stroke="#e4ac6d" strokeWidth="6.8"/>
    {Array.from({length:51},(_,i)=>{
      const t=-128+i*5.12,major=i%5===0
      return <path key={i} d={`M${at(major?44.8:47.6,t)}L${at(60,t)}`} stroke={major?'#203c34':'#f4f3d8'} strokeWidth={major?1.43:1.04}/>
    })}
    <g transform={`rotate(${index},90,88)`}>
      <path d="M86.8 25.6h6.4L90 43.4Z" fill="#aa4625" stroke="#fffcef" strokeWidth=".85"/>
    </g>
    <g fill="#557165" stroke="#e4ebe2" strokeWidth=".78">
      {[-1,1].map(k=><g key={k} transform={`translate(${90+26*k} 122)`}><circle r="3.4"/><path d="M-2 -2L2 2"/></g>)}
    </g>
    <path d="M90 45l-8 13h7l-1 8 10-13h-7z" fill="#608e79"/>
    <text textAnchor="middle" x="90" y="120" fill="#33584c" fontSize="9.7" letterSpacing=".4" fontWeight="650">kVA</text>
    <path d="M76 130H104M81 134H99" stroke="#95a694" strokeWidth="1"/>
    <g className="dial-pointer" style={{transform:'rotate('+rotation+'deg)'}}>
      <path d="M89.8 34.6L94 93L93 105L88 105L87.2 92Z" fill="#0e322238" transform="translate(1 2)"/>
      <path d="M89.9 33.2L93.4 92L92.7 105H87L86.8 91.5Z" fill={tint} stroke="#203d3766" strokeWidth=".51"/>
      <path d="M89.95 36L89.85 87" stroke="#fff7d3" opacity=".69" strokeWidth=".68"/>
    </g>
    <circle cx="90" cy="89" r="9.7" fill="#21403648"/><circle cx="90" cy="88" r="8.4" fill={id('gold')} stroke="#986331"/>
    <circle cx="90" cy="88" r="4.6" fill={id('metal')} stroke="#a28150"/>
    <rect x="87.1" y="87.5" width="5.8" height="1.18" rx=".5" fill="#53645c" transform="rotate(-25 90 88)"/>
    <path d="M29 72C34 37 75 14 113 29Q64 45 29 105C25 98 24 85 29 72" fill={id('shine')}/>
  </svg>
}
