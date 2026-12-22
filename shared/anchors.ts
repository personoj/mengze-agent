import { asNumber, type Snippet } from './extract.ts'
import { unit } from './format.ts'
import type { Industry } from './types.ts'
export type Anchor={start:number,end:number,idx:number}
const arabs=String.raw`\d+(?:[,，]\d{3})*(?:\.\d+)?(?:[ \t]*[万千百亿])?`
const han='[零〇一二两三四五六七八九十百千万亿点]+'
const escape=(s:string)=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')
const close=(a:number,b:number)=>Math.abs(a-b)<1e-6
// Pin a mark only to the original quote. Values edited in review must never
// cause another occurrence of the edited number to light up instead.
export function anchors(text:string,items:Snippet[],s:Industry):Anchor[]{
  const marks:Anchor[]=[]
  const assigned=(a:number,b:number)=>marks.some(t=>t.start<b&&a<t.end)
  for(const [idx,it] of items.entries()){
    const at=text.indexOf(it.quote)
    if(at<0||!it.quote.trim()||typeof it.value!=='number')continue
    const u=unit(it.metric,s)
    const alt:Record<string,string>={'天':'天|日|周|个星期|星期','小时/月':'小时','小时/批':'小时','kVA':'千伏安|kVA','㎡':'平方米|平米|㎡','%':'%|％'}
    const pattern=new RegExp('('+arabs+'|'+han+')(?:[ \\t]*('+ (alt[u]||escape(u)) +'))?','gi')
    const matches: (Anchor&{score:number})[]=[]
    for(const res of it.quote.matchAll(pattern)){
      let token=res[1],word=res[2]||''
      const start=at+res.index!
      // In "5 万元" and "5万元", 万 belongs to the unit. Avoid
      // interpreting 1200 千伏安 as 1.2M, too.
      if(!word&&/万|千|亿/.test(token.slice(-1))){
        const complete=text.slice(start+token.length-1).match(new RegExp('^(?:'+(alt[u]||escape(u))+')','i'))?.[0]
        if(complete){token=token.slice(0,-1);word=complete}
      }
      const value=asNumber(token)*(/周|星期/.test(word)?7:1)
      if(!close(value,it.value))continue
      const end=Math.max(start+res[0].length,start+token.length+word.length)
      const following=text.slice(end).match(/^\s*(?:年|天|吨|周|件|小时|个|日|月|家|万元|亿元|千伏安|平方米|㎡)/)?.[0]
      if(!word&&following||assigned(start,end))continue
      matches.push({idx,start,end,score:word?2:1})
    }
    const best=matches.sort((a,b)=>b.score-a.score)[0]
    if(best)marks.push({idx,start:best.start,end:best.end})
  }
  for(const [idx,it] of items.entries()){
    if(typeof it.value!=='string')continue
    const start=text.indexOf(it.quote),end=start+it.quote.length
    if(start>=0&&it.quote.length<=80&&!assigned(start,end))marks.push({idx,start,end})
  }
  return marks.sort((a,b)=>a.start-b.start)
}
