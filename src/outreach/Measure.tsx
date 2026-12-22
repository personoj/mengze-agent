import {count,url} from '../memory/materials.tsx'

const tau=Math.PI*2
function bearing(cx:number,cy:number,k:number,id:string){
  const m=(s:string)=>url(id+s)
  const rx=55,ry=34
  return <g transform={'translate('+cx+' '+cy+') scale('+k+')'}>
    <ellipse cx="2" cy="25" rx="66" ry="35" fill={m('shade')}/>
    <path d="M-55 0H55V26A55 34 0 1 1 -55 26Z" fill={m('silver')} stroke="#374946" strokeWidth="1.4"/>
    {[0,4,5.5,21,22.2,24].map((n,k)=><path key={n} d={'M-55 '+n+'a55 34 0 1 0 110 0'} fill="none" stroke={k%2?'#f6f7ea':'#2f4141'} opacity=".6" strokeWidth=".92"/>)}
    <ellipse rx={rx} ry={ry} fill={m('lathe')} stroke="#647474" strokeWidth="1.8"/>
    <ellipse rx="53" ry="32" stroke="#fffee6" strokeWidth=".8" fill="none"/>
    <ellipse rx="47" ry="29" fill="#2b4343" stroke="#42504c" strokeWidth="1.7"/>
    <ellipse rx="44" ry="27" fill={m('brass')} stroke="#f8edce" strokeWidth=".9"/>
    {count(13).map(n=><g key={n} transform={'translate('+(36.4*Math.cos(tau*n/13))+' '+(22.5*Math.sin(tau*n/13))+')'}>
      <ellipse rx="8" ry="5.5" fill="#583e1e" stroke="#f9d894" strokeWidth=".86"/>
      <ellipse rx="6.7" ry="5" cy="-.36" fill={m('ball')} stroke="#373331" strokeWidth=".6"/>
      <ellipse cx="-2" cy="-2.5" rx="2.7" ry=".85" fill="#fffffd" opacity=".88"/>
    </g>)}
    <ellipse rx="27" ry="16.6" fill={m('lathe')} stroke="#fafce5" strokeWidth=".84"/>
    <ellipse rx="18.1" ry="11.9" fill={m('nozzle')} stroke="#33413c" strokeWidth="1.5"/>
    <path d="M-17 2Q0 -7 17 2Q8 12 0 11Q-12 10 -17 2" fill="#223036" opacity=".88"/>
    <path d="M-12 7Q1 2 13 7Q0 15 -12 7" fill="#bbceb8"/>
    <ellipse rx="21.5" ry="13.2" fill="none" stroke="#344742" strokeWidth=".54"/>
  </g>
}
export function Measure({id}:{id:string}){
  const m=(s:string)=>url(id+s)
  return <>
    <defs>
      <linearGradient id={id+'lathe'} x1="0.14" y1=".15" x2=".83" y2=".89">
       {['#405354','#a1b5b0','#e6e9d8','#97b1b0','#f8fbf4','#7f9a9b','#fff7ce','#f5fbef','#66797a'].map((c,i)=><stop key={i} offset={i/8} stopColor={c}/>)}
      </linearGradient>
      <radialGradient id={id+'ball'} cx=".28" cy=".21" r=".84">
        {['#fffffc','#c9dad6','#5f7e7d','#334344','#e5ebd8'].map((c,i)=><stop key={i} offset={i/4} stopColor={c}/>)}
      </radialGradient>
    </defs>
    {bearing(69,102,.78,id)}
    <g transform="translate(12 65) rotate(-12)">
      <path d="M4 8H211V26H4Z" fill="#344340" opacity=".32"/>
      <path d="M4 6H211V23H4Z" fill={m('lathe')} stroke="#526463" strokeWidth=".98"/>
      <path d="M4 7H211M7 22H211" stroke="#f8f8ec" strokeWidth=".83"/>
      {count(96).map(i=><path key={i} d={'M'+(9+i*2.1)+' 8v'+(i%10===0?6:i%5===0?4.8:3.05)} stroke="#2e433f" strokeWidth=".64"/>)}
      {count(10).map(i=><text key={i} x={9+i*21} y="19.5" textAnchor="middle" fontFamily="Consolas,monospace" fontSize="6.7" fontWeight="600" fill="#3d5049">{i*10}</text>)}
      <path d="M2 -30L7 -30L11 -22L18 8V38L11 71H6L0 30V10L2 5Z" fill={m('lathe')} stroke="#384742" strokeWidth="1.28"/>
      <path d="M18 34L11 71H7M8 -26L16 4" stroke="#fcfbea" fill="none" strokeWidth="1.3"/>
      <path d="M107 -28H112L115 3L124 30H111L110 71H104L95 35L96 4Z" fill={m('silver')} stroke="#42524b" strokeWidth="1"/>
      <path d="M109 -27L98 3M103 67L96 33" stroke="white" fill="none"/>
      <path d="M99 -2H142Q150 0 150 7V30H94L91 6Z" fill={m('book')} stroke="#263f39" strokeWidth="1.4"/>
      <path d="M94 1H142Q147 2 147 10" fill="none" stroke="#91cab2" strokeWidth=".86"/>
      <rect x="99" y="3" width="44" height="16" rx="2.1" fill="#1b3634" stroke="#bcc8af" strokeWidth=".56"/>
      <rect x="101" y="5" width="40" height="11.9" rx="1" fill="#d5e2c1"/>
      <text x="121" y="14" fill="#324839" textAnchor="middle" fontSize="7.6" fontFamily="Consolas,monospace" fontWeight="650">CHECK</text>
      {['#bef7d8','#ffc87b','#ffeeb9'].map((c,i)=><circle key={c} cx={108+i*13} cy="24" r="2.63" fill={c} stroke="#234d43" strokeWidth="1.2"/>)}
      <rect x="116" y="-9" width="10.5" height="7.5" rx=".9" fill={m('brass')} stroke="#896538" strokeWidth=".81"/>
      {count(5).map(i=><path key={i} d={'M'+(116.5+2*i)+' -8v6'} stroke="#886b41" strokeWidth=".58"/>)}
      <rect x="131" y="31" width="13" height="6.4" fill={m('nozzle')} stroke="#424e48"/>
      {count(7).map(i=><path key={i} d={'M'+(132+1.73*i)+' 32v5'} stroke="#f8f0d8" strokeWidth=".61"/>)}
    </g>
    {bearing(155,125,1.1,id)}
    {bearing(172,92,.64,id)}
  </>
}
