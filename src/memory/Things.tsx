import {memo,useId} from 'react'
import type {Chapter} from '../../shared/memory.ts'
import type {Industry} from '../../shared/types.ts'
import {useDesk} from '../store.tsx'
import {Lorry} from '../freight/Truck.tsx'
import {Cast,stockShape} from '../model/Stock.tsx'
import {Garden} from '../model/Garden.tsx'
import {Pouch} from '../press/pouch.tsx'
import {sampleRecords} from '../press/Receipt.tsx'
import {Material,url,count} from './materials.tsx'
import {JournalBook,Voucher} from './Papers.tsx'
import {Cassette} from './Cassette.tsx'
function Collection({id,s,chapter}:{id:string,s:Industry,chapter:Chapter}){
 const shape=stockShape(s),base=shape==='film'?'cedar':shape==='metal'?'slate':'frost'
 return <>
  <Cast id={id} shape={shape} sector={s}/>
  <g transform="matrix(1 -.14 .34 .56 6 77)">
    <rect x="3" y="4" width="117" height="64" rx="4" fill="#42554b"/>
    <rect y="3" width="118" height="63" rx="5" fill="#387961"/>
    <rect width="118" height="61" rx="4" fill={url(id+'book')} stroke="#264c3e" strokeWidth=".98"/>
    <rect x="3" y="3" width="112" height="55" rx="2" fill={url(id+'woven')} stroke="#f1ce86" strokeWidth=".82"/>
    <path d="M8 4V57M11 4V57" stroke="#184938" strokeWidth="1.15"/>
    <path d="M99 4V57" stroke="#846633" strokeWidth="2.4"/>
  </g>
  <g transform="translate(-1 -2)">
    {[[58,16,.9],[98,11,.91],[77,32,.94]].map(([x,y,z],i)=><g key={i} transform={`translate(${x} ${y}) scale(${z})`}>
      <ellipse cx="3" cy="73" rx="33" ry="12" fill={url(id+'shade')}/>
      <use href={'#'+id+(i===2&&chapter.version?.verdict==='prepare'?'gold':i===1?'jade':base)}/>
    </g>)}
  </g>
 </>
}
function Revised({id,s,chapter}:{id:string,s:Industry,chapter:Chapter}){
  const lower=(chapter.version?.load??0)<(chapter.previous?.load??0)
  const shape=stockShape(s)
  return <>
    <Cast id={id} shape={shape} sector={s}/>
    <g transform="matrix(.92 -.14 .36 .65 13 65)">
      <rect y="2" width="118" height="79" rx="3" fill="#ab9670"/>
      <rect width="118" height="79" rx="3" fill={url(id+'paper')}/>
      <path d="M8 7H110V65H8ZM8 17H110M8 30H110M8 43H110M8 56H110M30 7V65M90 7V65M64 7V65" fill="none" stroke="#a0b1a0"/>
      <path d="M37 22L44 26L54 18" fill="none" stroke="#266e5c" strokeWidth="3"/>
      <path d="M28 43l67 -18M28 46L95 30" fill="none" stroke="#b7522e" strokeWidth="1.5"/>
    </g>
    <g transform="translate(53 19) rotate(-9 0 77) scale(.93)">
      <ellipse cx="2" cy="76" rx="35" ry="10" fill={url(id+'shade')}/>
      <use href={'#'+id+(lower?'gold':'jade')}/>
    </g>
    <g transform="translate(95 54) rotate(7)">
      <ellipse cx="5" cy="49" rx="36" ry="10" fill={url(id+'shade')}/>
      <path d="M-15 12V-5C-15-26 15-26 15-5V12" stroke="#3f453d" strokeWidth="8" fill="none"/>
      <path d="M-15 12V-5C-15-26 15-26 15-5V12" stroke={url(id+'silver')} strokeWidth="6.9" fill="none"/>
      <path d="M-16 7V-5C-16-24 13-24 13-5V10" fill="none" stroke="#fffced" strokeWidth="1.62" opacity=".74"/>
      {!lower&&<rect x="10.8" y="4" width="10" height="7" fill="#efeedb"/>}
      <rect x="-21" width="49" height="37.4" y="8" rx="7" fill="#815a2f"/>
      <rect x="-24" width="49" height="37" y="7" rx="6" fill={url(id+'brass')} stroke="#7d592b" strokeWidth=".77"/>
      <rect x="-24" width="49" height="37" y="7" rx="6" fill={url(id+'woven')} opacity=".6"/>
      <rect x="-24" width="49" height="37" y="7" rx="6" fill={url(id+'depth')} opacity=".7"/>
      {count(5).map(i=><path key={i} d={`M-22 ${33+i*1.75}H23`} stroke="#79532c" strokeWidth=".44" opacity=".65"/>)}
      <circle r="7.2" cy="23" fill="#684327" opacity=".63"/>
      <circle r="6.36" cy="23.5" fill={url(id+'knob')}/>
      <path d="M-1 23a2.4 2.4 0 1 1 2 0l1 4H-2Z" fill="#372b20"/>
    </g>
  </>
}
export const Thing=memo(function Thing({s,chapter,playhead=0}:{s:Industry,chapter:Chapter,playhead?:number}){
  const {b}=useDesk()
  const id=useId().replace(/[^a-z0-9]/gi,'')+'memo'
  const k=chapter.kind
  if(k==='consignment')return <svg className="thing-art for-consignment" viewBox="-15 -37 227 166" fill="none" aria-hidden="true">
    <Cast id={id} shape={stockShape(s)} sector={s}/>
    <g transform="translate(1 4) rotate(-4 90 52)">
      <Lorry tag={id} full={!!chapter.action?.outcome?.transaction?.quantity} unitName={s.unit} seal label={b.orgs.find(o=>o.id===chapter.action?.org)?.name??''}/>
    </g>
  </svg>
  if(k==='pilot'&&chapter.action?.participants?.length&&s.name==='食品包装'){
    const jobs=sampleRecords(b,chapter.action,true).slice(0,3)
    return <div className={'thing-pouches n'+jobs.length} aria-hidden="true">{jobs.map(job=><Pouch key={job.org} job={{id:job.org,name:job.name,style:job.style,title:job.title,active:true}}/>)}</div>
  }
  if(k==='pattern'||k==='pilot')return <div className="thing-park" aria-hidden="true"><Garden sector={s} working/></div>
  return <svg className={'thing-art for-'+k} viewBox="0 0 160 121" fill="none" aria-hidden="true">
    <Material id={id}/>
    <ellipse cx="85" cy="104" rx="70" ry="14" fill={url(id+'shade')} opacity=".44"/>
    {k==='call'?<Cassette id={id} playhead={playhead}/>:k==='plan'?<Collection id={id} chapter={chapter} s={s}/>:k==='change'?<Revised id={id} chapter={chapter} s={s}/>:k==='invoice'||k==='entry'?<Voucher id={id} chapter={chapter}/>:<JournalBook id={id} chapter={chapter}/>}
  </svg>
})
