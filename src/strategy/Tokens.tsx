import {useId} from 'react'

// Miniature measuring pieces. The two samples share a zero and a common
// vertical scale. The ring's brass notch marks the local operating rule.
function Samples({id,then,now}:{id:string,then:number,now:number}){
  const scale=55/(Math.max(then,now)||1)
  function column(x:number,y:number,length:number,old:boolean){
    const n=old?'old':'new'
    const h=Math.max(.3,length*scale)
    const top=y-h
    const r=(d:string)=>'url(#'+id+d+')'
    return <g>
      <ellipse cx={x+3} cy={y+4} rx="28" ry="10" fill={r('shade')}/>
      <g transform={`translate(${x} ${top})`}>
        <path d={`M-18 0V${h}l18 9 18-9V0Z`} fill={r(n+'Wall')}/>
        {Array.from({length:Math.floor((h-.8)/4.2)},(_,i)=>{
          const y=h-(i+1)*4.2
          return <g key={i} opacity={old?.44:.54} transform={'translate(0 '+y+')'}>
            <path d="M-18 0l18 9L18 0" fill="none" stroke={old?'#807c65':'#103d35'} strokeWidth=".82"/>
            <path d="M-18 .96l18 9L18 .96" fill="none" stroke="#fffde3" strokeWidth=".54"/>
          </g>
        })}
        <path d={`M0 9v${h-.2}M-17 1v${h-.2}`} stroke="#ffffd3" opacity=".45" strokeWidth="1.1"/>
        <path d="M-18 0L0-9 18 0 0 9Z" fill={r(n+'Cap')} stroke={old?'#b8ae94':'#34766c'} strokeWidth=".65"/>
        <path d="M-15 0L0-7 15 0 0 7Z" fill="none" stroke={old?'#c0bfa8':'#fff2c4'} opacity=".74" strokeWidth=".84"/>
        <path d="M-17.5 0L0 8.73 17.5 0" fill="none" stroke="#fff9db" strokeWidth=".92"/>
        <path d="M-7 0L0-3.5 7 0 0 3.5Z" fill={old?'#c4b799':'#fff4c5'} opacity=".62"/>
      </g>
    </g>
  }
  return <>{column(27,70,then,true)}{column(69,70,now,false)}</>
}

function Disc({id,p,rule}:{id:string,p:number,rule:number}){
  const start=-Math.PI/2
  const r=(d:string)=>'url(#'+id+d+')'
  const ratio=Math.max(0,Math.min(1,p/100))
  const arc=(rad:number,at:number)=>[Math.cos(at)*rad,Math.sin(at)*rad].map(n=>Number(n.toFixed(2))).join(' ')
  const cut=start+Math.PI*2*ratio
  return <g transform="translate(48 39)">
    <ellipse cx="4" cy="26" rx="48" ry="22" fill={r('shade')}/>
    <ellipse cy="14" rx="39" ry="22" fill={r('oldWall')}/>
    <path d="M-39 13v-14h78v14a39 22 0 0 1 -78 0" fill={r('oldWall')}/>
    <g transform="scale(1 .565)">
      {Array.from({length:19},(_,i)=><path key={i} d={'M'+arc(38.7,.05+i*.169)+'v22'} fill="none" stroke="#fffde4" strokeWidth=".8" opacity=".6"/>)}
      {ratio>.25&&<path d={ratio>=.75?'M39 0v23a39 39 0 0 1-78 0V0Z':`M39 0v23a39 39 0 0 1${Math.cos(cut)*39} ${Math.sin(cut)*39}v-23Z`} fill={r('newWall')}/>}
      <circle r="39" fill={r('oldCap')} stroke="#9d9c81" strokeWidth="1.25"/>
      {ratio>0&&(ratio>=1?<circle r="39" fill={r('newCap')}/>:<path d={`M0 0L0 -39A39 39 0 ${ratio>.5?1:0} 1 ${arc(39,cut)}Z`} fill={r('newCap')}/>)}
      <circle r="38.4" stroke="#fffdec" strokeWidth="1.35" opacity=".82" fill="none"/>
      {Array.from({length:50},(_,j)=><path key={j} d={'M0-36.7v'+(j%5===0?5.3:2.2)} transform={'rotate('+7.2*j+')'} stroke={j/50<=ratio?'#fcf2ce':'#968e6f'} strokeWidth={j%5===0?1.6:1} opacity={j%5===0?.94:.62}/>)}
      <path d={'M0 -39V-18M0 0L'+arc(39,cut)} stroke="#fff2c7" strokeWidth="1.22" fill="none"/>
      <circle r="19" fill={r('oldWall')} stroke="#fff4ce" strokeWidth="1.45"/>
      <circle r="16.4" fill="#394f41" opacity=".4"/>
      <circle r="13.8" fill={r('oldCap')} stroke="#fffdea"/>
      <circle r="9.8" fill="none" stroke="#ae8d53" strokeWidth="1.35"/>
      <g transform={'rotate('+3.6*rule+')'}>
        <path d="M-5 -44h10L0-28Z" stroke="#815d36" strokeWidth="1.45" fill="#d9943e"/>
        <path d="M-4 -43h7l-3 10" fill="#ffe19d"/>
      </g>
    </g>
  </g>
}

export function Tokens({then,now,rule,alert=false}:{then?:number|null,now:number|null,rule?:number,alert?:boolean}){
  const id='metric'+useId().replace(/\W/g,'')
  if(now==null||rule==null&&then==null)return null
  return <svg className="measurement" viewBox="0 0 96 88" fill="none" aria-hidden="true">
    <defs>
      <radialGradient id={id+'shade'}><stop stopColor="#344738" stopOpacity=".33"/><stop offset="1" stopColor="#627760" stopOpacity="0"/></radialGradient>
      <linearGradient id={id+'oldWall'}>
        {['#aaa58e','#e9dec3','#cfc5a8','#aaa084','#928b71','#c9bda2'].map((c,i)=><stop key={i} stopColor={c} offset={[0,.12,.498,.505,.89,1][i]}/>)}
      </linearGradient>
      <linearGradient id={id+'newWall'}>
        {(alert?['#895130','#e4ac6d','#be773f','#a35434','#76442d','#bf7143']:['#32776c','#5aa092','#348171','#1b6555','#12423e','#357769']).map((c,i)=><stop key={i} stopColor={c} offset={[0,.12,.498,.505,.89,1][i]}/>)}
      </linearGradient>
      <linearGradient id={id+'oldCap'} x2="1" y2=".78"><stop stopColor="#f5f4e8"/><stop offset="1" stopColor="#e3d9bc"/></linearGradient>
      <linearGradient id={id+'newCap'} x2=".9" y2="1"><stop stopColor={alert?'#eeb679':'#84c6a8'}/><stop offset="1" stopColor={alert?'#d38446':'#248570'}/></linearGradient>
    </defs>
    {rule==null?<Samples id={id} then={then!} now={now}/>:<Disc id={id} p={now} rule={rule}/>}
  </svg>
}
