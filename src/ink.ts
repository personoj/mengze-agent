/**
 * On a few Windows remote desktops even a 32 px glyph has no gray edges.
 * Keep DOM text in place. A high resolution alpha mask supplies only the ink.
 * On a normal screen none of these measurement / paint paths run.
 */
type Stamp={url:string,width:number,height:number}
type RecordLine={el:HTMLSpanElement,text:string,key:string}
const cache=new Map<string,Stamp>()
const lines=new Map<Element,RecordLine>()
let watching:ResizeObserver|undefined
const high=document.createElement('canvas')
const low=document.createElement('canvas')
const ctx=high.getContext('2d',{willReadFrequently:true})
const out=low.getContext('2d',{willReadFrequently:true})
const pad=3

function imprint(font:string,letter:string,size:number,density:number,w:number,h:number,text:string,key:string){
  if(!ctx||!out)return
  if(cache.has(key))return cache.get(key)!
  // Each mask pixel maps to one device pixel. Snap the logical position below.
  const width=Math.ceil((w+2*pad)*density),height=Math.ceil((h+2*pad)*density)
  if(width>4200||height>400||width*height>720000)return
  const scale=density<=1.6?5:3
  high.width=width*scale;high.height=height*scale
  low.width=width;low.height=height
  ctx.scale(density*scale,density*scale)
  ctx.font=font;ctx.letterSpacing=letter
  ctx.fillStyle='#111'
  const info=ctx.measureText(text)
  ctx.fillText(text,pad,pad+(h+info.fontBoundingBoxAscent-info.fontBoundingBoxDescent)/2)
  out.imageSmoothingEnabled=true;out.imageSmoothingQuality='high'
  out.drawImage(high,0,0,width,height)
  const url=low.toDataURL('image/png')
  if(cache.size>=250)cache.delete(cache.keys().next().value!)
  const val={url,width:width/density,height:height/density}
  cache.set(key,val)
  return val
}
function polish(row:RecordLine){
  if(!ctx)return
  const {el,text}=row
  if(!el.isConnected||!el.offsetWidth||text.length>110)return
  const st=getComputedStyle(el)
  const weight=st.fontWeight,size=parseFloat(st.fontSize)
  const density=Math.max(1,Math.min(window.devicePixelRatio,2))
  const h=parseFloat(st.lineHeight)||el.offsetHeight
  const width=parseFloat(st.width)||el.offsetWidth
  const font=st.fontStyle+' '+weight+' '+size+'px '+st.fontFamily
  const letter=st.letterSpacing==='normal'?'0px':st.letterSpacing
  const key=[font,letter,density,h,text].join('|')
  const stamp=[key,width,st.textAlign].join('|')
  if(row.key===stamp)return
  function clear(){
    row.key=''
    delete el.dataset.imprint
  }
  delete el.dataset.lettered
  if(el.offsetHeight>h*1.41){
    clear()
    if(inkRuns(el,text))el.dataset.lettered='true'
    return
  }
  if(size<10||size>100||document.fonts.status!=='loaded')return clear()
  ctx.font=font;ctx.letterSpacing=letter
  const w=ctx.measureText(text).width
  if(w>width+size*.22||w<1)return clear()
  const print=imprint(font,letter,size,density,w,h,text,key)
  if(!print)return clear()
  const x=st.textAlign==='center'?(width-w)/2:['right','end'].includes(st.textAlign)?width-w:0
  const box=el.getBoundingClientRect()
  const align=(v:number)=>Math.round(v*density)/density
  el.style.setProperty('--print-left',(align(box.left+x-pad)-box.left)+'px')
  el.style.setProperty('--print-top',(align(box.top-pad)-box.top)+'px')
  el.style.setProperty('--print-w',print.width+'px')
  el.style.setProperty('--print-h',print.height+'px')
  el.style.setProperty('--print-ink','url("'+print.url+'")')
  el.dataset.imprint='true'
  row.key=stamp
}
function safePaint(row:RecordLine){
  try{polish(row)}catch{delete row.el.dataset.imprint}
}
export function smoothLine(el:HTMLSpanElement,text:string){
  if(typeof ResizeObserver==='undefined'||!ctx||!out||!CSS.supports('mask-image','url("data:,")'))return
  if(!watching){
    watching=new ResizeObserver(entries=>{
      for(const entry of entries){
        const line=lines.get(entry.target)
        if(line)safePaint(line)
      }
    })
    document.fonts.addEventListener('loadingdone',()=>{
      for(const row of lines.values())if(!row.key)safePaint(row)
    })
  }
  const row={el,text,key:''}
  lines.set(el,row)
  watching.observe(el)
  if(document.fonts.status==='loaded')safePaint(row)
  else void document.fonts.ready.then(()=>{if(lines.get(el)===row)safePaint(row)})
  return()=>{
    watching?.unobserve(el)
    lines.delete(el)
    delete el.dataset.lettered
    delete el.dataset.imprint
  }
}



// Keep the browser's own Chinese line breaks, punctuation and highlighted
// ranges. Use one mask per natural line, only on monochrome Windows sessions.
function inkRuns(el:HTMLSpanElement,text:string){
  if(!ctx||!el.isConnected||!el.offsetWidth||text.length>260||document.fonts.status!=='loaded')return false
  const node=el.firstChild
  if(!node||node.nodeType!==Node.TEXT_NODE||text!==node.textContent||!text.trim())return false
  const style=getComputedStyle(el)
  const density=Math.max(1,Math.min(window.devicePixelRatio,2))
  const size=parseFloat(style.fontSize)
  if(size<10||size>55||style.writingMode!=='horizontal-tb')return false
  const letter=style.letterSpacing==='normal'?'0px':style.letterSpacing
  const font=style.fontStyle+' '+style.fontWeight+' '+size+'px '+style.fontFamily
  const origin=el.getClientRects()[0]
  const range=document.createRange()
  range.selectNodeContents(el)
  const boxes=Array.from(range.getClientRects()).filter(b=>b.width>.4)
  if(!origin||!boxes.length||boxes.length>8||boxes.some((b,j)=>j&&b.top-boxes[j-1].top<.65*size))return false
  let cursor=0
  const printed:{piece:Stamp,box:DOMRect}[]=[]
  for(let i=0;i<boxes.length;i++){
    const box=boxes[i]
    let end=text.length
    if(i<boxes.length-1){
      let lo=cursor+1,hi=text.length
      while(hi-lo>1){
        const mid=Math.floor((hi+lo)/2)
        range.setStart(node,cursor)
        range.setEnd(node,mid)
        if(range.getBoundingClientRect().bottom>box.bottom+.5*size)hi=mid
        else lo=mid
      }
      end=lo
    }
    ctx.font=font
    ctx.letterSpacing=letter
    const part=text.slice(cursor,end).replace(/[ \t\r\n]+/g,' ')
    cursor=end
    // Leading and trailing white space on either side of a line wrap may
    // collapse. Retain the form whose advance actually matches the DOM.
    const choices=[...new Set([part,part.trimStart(),part.trimEnd(),part.trim()])].filter(x=>x.trim()).map(t=>({t,w:ctx!.measureText(t).width})).sort((a,b)=>Math.abs(a.w-box.width)-Math.abs(b.w-box.width))
    if(!choices.length)return false
    const {t,w}=choices[0]
    if(w<1||Math.abs(w-box.width)>Math.max(w*.045,size*.17))return false
    const h=box.height
    const piece=imprint(font,letter,size,density,w,h,t,[font,letter,density,h,t].join('|'))
    if(!piece)return false
    printed.push({piece,box})
  }
  const snap=(x:number)=>Math.round(x*density)/density
  const x0=snap(Math.min(...printed.map(x=>x.box.x))-pad)
  const y0=snap(printed[0].box.y-pad)
  const masks=printed.map(({piece,box})=>({
    mask:'url("'+piece.url+'")',
    x:snap(box.x-pad)-x0,y:snap(box.y-pad)-y0,w:piece.width,h:piece.height
  }))
  el.style.setProperty('--run-left',x0-origin.left+'px')
  el.style.setProperty('--run-top',y0-origin.top+'px')
  el.style.setProperty('--run-w',Math.ceil(Math.max(...masks.map(m=>m.x+m.w)))+'px')
  el.style.setProperty('--run-h',Math.ceil(Math.max(...masks.map(m=>m.y+m.h)))+'px')
  el.style.setProperty('--run-ink',masks.map(m=>m.mask+' '+m.x+'px '+m.y+'px / '+m.w+'px '+m.h+'px no-repeat').join(','))
  return true
}
type Stroke={el:HTMLSpanElement,text:string}
const groups=new Map<HTMLElement,Set<Stroke>>()
let compositions:ResizeObserver|undefined
function paintRun({el,text}:Stroke){
  try{
    if(inkRuns(el,text)){el.dataset.lettered='true';return}
  }catch{/* keep readable browser text if a platform lacks canvas metrics */}
  delete el.dataset.lettered
}
export function composeRun(el:HTMLSpanElement,text:string){
  if(typeof ResizeObserver==='undefined'||!ctx||!out||!CSS.supports('mask-image','url("data:,")'))return
  let block=el.parentElement
  while(block&&/^(inline|contents)$/.test(getComputedStyle(block).display))block=block.parentElement
  if(!block)return
  if(!compositions){
    compositions=new ResizeObserver(entries=>{
      for(const e of entries)groups.get(e.target as HTMLElement)?.forEach(paintRun)
    })
    document.fonts.addEventListener('loadingdone',()=>{
      for(const g of groups.values())g.forEach(r=>{if(!r.el.dataset.lettered)paintRun(r)})
    })
  }
  const strokes=groups.get(block)??new Set<Stroke>()
  const stroke={el,text}
  strokes.add(stroke)
  if(!groups.has(block)){
    groups.set(block,strokes)
    compositions.observe(block)
  }
  if(document.fonts.status==='loaded')paintRun(stroke)
  else void document.fonts.ready.then(()=>{if(strokes.has(stroke))paintRun(stroke)})
  return()=>{
    strokes.delete(stroke)
    if(!strokes.size){groups.delete(block);compositions?.unobserve(block)}
    delete el.dataset.lettered
  }
}


export function needsCoverage(){
  try{
    if(matchMedia('(forced-colors: active)').matches||window.devicePixelRatio>2)return false
    const ctx=document.createElement('canvas').getContext('2d')
    if(!ctx)return false
    ctx.font='32px sans-serif'
    ctx.fillText('云梦AZV',8,44)
    const pixels=ctx.getImageData(0,0,166,55).data
    let hasInk=false
    for(let i=3;i<pixels.length;i+=4){
      if(pixels[i]!==0&&pixels[i]!==255)return false
      if(pixels[i])hasInk=true
    }
    return hasInk
  }catch{return false}
}
