import type { Book,Inquiry,Turn } from '../../shared/types.ts'
import type { Council } from '../../shared/council.ts'
import {pressHeadings} from '../model/letterpress.ts'
import paperStyle from './minutes.css?raw'
import {priorityRule} from '../../shared/council.ts'
import {displayValue,fullDate,label,mmdd,now,recordKind,time} from '../../shared/format.ts'

function e(text:string|number){return String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;")}

const mark=`<svg viewBox="0 0 42 42" width="31" height="31" fill="currentColor" aria-hidden="true">
 <path d="M2 18C12 20 11 8 20 8C28 8 29 16 40 12C34 19 30 20 23 16C14 10 12 23 2 18Z M1 23C13 26 14 14 23 20C29 24 32 22 41 18C34 28 28 28 21 25C15 22 9 31 1 23Z M4 29C15 33 15 25 23 29C27 31 32 29 37 27C30 35 25 34 21 33C14 31 12 36 4 29Z"/><circle cx="30.5" cy="8" r="3.1" fill="#d78350"/>
</svg>`
function watermark(){
  const lines=Array.from({length:39},(_,i)=>{
    const y=44+1.95*i
    return `<path d="M8 ${y+15} C163 ${y+87-i*.74},204 ${y-73+i*.89},306 ${y-16} S427 ${y-71},550 ${y-38}"/>`
  })
  return `<svg class="water" viewBox="0 0 530 130" fill="none" aria-hidden="true">
    <defs><linearGradient id="mist"><stop stop-color="#8da892" stop-opacity="0"/><stop offset=".74" stop-color="#4d8a76" stop-opacity=".45"/><stop offset="1" stop-color="#2d6954" stop-opacity=".73"/></linearGradient>
      <linearGradient id="sun" x2="0" y2="1"><stop stop-color="#eaa55d"/><stop offset="1" stop-color="#f7dc9b" stop-opacity=".24"/></linearGradient></defs>
    <circle cx="389" cy="37" r="32" fill="url(#sun)"/><g stroke="#fff5dd" stroke-width="2"><path d="M348 30h51m7 0h24m-96 8h35m10 0h32"/></g>
    <g stroke="url(#mist)" stroke-width=".69">${lines.join('')}</g></svg>`
}
function shiftBands(c:Council){
  const keys=c.order.slice(0,7)
  if(keys.length<2||c.order.length>7)return ''
  const h=20*keys.length
  return `<svg class="weave" viewBox="0 0 142 ${h}" height="${h}" width="142" fill="none" aria-hidden="true">
    ${keys.map((k,i)=>{
      const a=c.was.indexOf(k),y=10+a*20,end=10+i*20
      const ink=i===0?'#106555':a===0?'#b77d37':'#9ab5a1'
      const path=`M18 ${y}C65 ${y} 74 ${end} 124 ${end}`
      return `<path d="${path}" stroke="#ecf3e9" stroke-width="8"/><path d="${path}" stroke="${ink}" stroke-width="3.7" stroke-linecap="round"/>
       <g fill="${ink}"><circle cx="14" cy="${y}" r="4"/><circle cx="128" cy="${end}" r="5"/></g>
       <g stroke="#f5f8f4" stroke-width="1.6"><path d="M125.5 ${end}h5"/><path d="M128 ${end-2.5}v5"/></g>`
    }).join('')}</svg>`
}
export function minutes(b:Book,c:Council,q:Inquiry,turn?:Turn,stale=false){
  const title=e(b.area)+' · 产业会商单',at=now()
  const facts=c.rows.flatMap(item=>item.refs).filter((id,i,a)=>a.indexOf(id)===i).map(id=>b.facts.find(f=>f.id===id)).filter(f=>f!=null)
  const marker=b.demo?'演练 · 虚构资料':'地方档案'
  const anchor=(k:number)=>'f'+(k+1)
  const rows=c.rows.map((row,i)=>{
    const name=e(row.a.s.name)
    const links=row.refs.map(id=>facts.findIndex(f=>f.id===id)).filter(k=>k>=0)
    const cites=links.slice(0,4).map(k=>`<a href="#${anchor(k)}" title="${e(facts[k].source)}">${k+1}</a>`).join(' ')
    const delta=c.moved?c.was.indexOf(row.a.s.id)-i:0
    const badge=delta?`<small class="move ${delta>0?'up':'down'}">${delta>0?'↑':'↓'} ${Math.abs(delta)} 位</small>`:''
    return `<article>
      <div class="number"><i>${String(i+1).padStart(2,'0')}</i>${badge}</div>
      <div class="todo">
        <div class="kind"><b>${name}</b><em>${e(row.group)}</em><strong>${e(row.measure)}</strong></div>
        <h2>${e(row.action)}</h2>
        <p>${e(row.text)}</p>
        ${links.length?`<small class="refs">查依据　${cites} ${links.length>4?`<a href="#${anchor(links[4])}">另 ${links.length-4} 条</a>`:''}</small>`:''}
      </div>
    </article>`
  }).join('')
  const sources=facts.map((f,i)=>{
    const sector=b.sectors.find(s=>s.id===f.sid)!
    const noun=b.orgs.find(o=>o.id===f.org)?.name??sector.name
    return `<li id="${anchor(i)}"><span class="ref-num">${i+1}</span>
      <div><b>${e(noun)} · ${e(label(f.metric,sector))}　${e(displayValue(f,sector))}</b><span>${e(recordKind(f))}　${e(f.date)}</span>
        <p>${e(f.source)}　/　${e(f.scope)}</p></div><a href="#agenda" title="返回议程">↑</a></li>`
  }).join('')
  const change=c.moved?`<section class="moved">
    <div><b>这次为什么换序</b><p>${e(c.moveNote)}</p>
    <small>${e(c.actionPhase)}　${c.was.map(sid=>e(b.sectors.find(s=>s.id===sid)!.name)).join('　→　')}</small></div>
    ${shiftBands(c)}</section>`:''
  const memo=turn?`<div class="opinion"><h2>${stale?'以往意见 · 相关材料已更新':'会商意见'}</h2><p>${e(turn.answer)}</p>
   <small>${e(mmdd(turn.at))} ${e(time(turn.at))}　·　${e(turn.model==='local'?'本地研判':turn.model==='deepseek-v4-pro'?'DeepSeek Pro':'DeepSeek Flash')}</small></div>`:''
  return `<!doctype html><html lang="zh-CN"><head><meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">
  <meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>
  <style>${paperStyle}</style></head><body>
  <main id="agenda"><header>${watermark()}<div class="brand">${mark}梦泽<span>${marker}</span></div>
  <h1>${title}</h1><div class="date">${fullDate(at)}　${time(at)}　/　${e(b.owner)} 整理</div></header>
  <div class="main">
    <p class="subject">${e(turn?.q??q.question)}</p>${change}${rows}
    <p class="rule">排序依据　${e(priorityRule)}</p>${memo}
    <footer><span>${e(b.name)}</span><span>${facts.length} 条依据　·　会商时的档案快照</span></footer>
  </div></main>
  ${sources?'<section class="appendix"><div class="source-head"><h2>跟进依据</h2><a href="#agenda">返回议程 ↑</a></div><ol>'+sources+'</ol></section>':''}
  </body></html>`
}
export function saveMinutes(b:Book,c:Council,q:Inquiry,turn?:Turn,stale=false){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([pressHeadings(minutes(b,c,q,turn,stale))],{type:'text/html;charset=UTF-8'}))
  a.download=(b.area+' · 产业会商单 · '+mmdd(now())+'.html').replace(/[\\/:*?"<>|]/g,'_')
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),20000)
}
