/**
 * A downloaded file is script-free and cannot rely on the host's web fonts.
 * For short display headings only, carry the printed ink as an alpha mask.
 * The underlying HTML string remains searchable and is used in print, narrow
 * layouts, high contrast mode and clients without mask support.
 */
type Face='serif'|'number'|'sans'
const faces:Record<Face,string>={
  serif:'"Noto Serif SC Variable","Songti SC",SimSun,serif',
  sans:'"Noto Sans SC Variable","Microsoft YaHei UI",sans-serif',
  number:'Georgia,"Times New Roman",serif'
}
const lines:[string,Face,number][]=[
 ['h1','serif',700],['.subject,.opinion h2,.appendix h2','serif',650],
 ['article .todo>h2,.todo .kind b,.moved b','sans',610],['.number i','number',580],
 ['.passage-route>li>b,.passage-todo b,.play-voucher b','sans',610]
]
export function pressHeadings(html:string){
  try{
    const d=new DOMParser().parseFromString(html,'text/html')
    const canvas=document.createElement('canvas')
    const g=canvas.getContext('2d')
    if(!g)return html
    const css:string[]=[]
    const fontSize=69
    const make=(str:string,face:Face,weight:number)=>{
      const font=weight+' '+fontSize+'px '+faces[face]
      g.font=font
      const m=g.measureText(str)
      if(m.width>2560||m.width<=0||!(m.actualBoundingBoxAscent>0))return
      const w=Math.ceil(m.width)+6,h=Math.ceil(fontSize*1.36)
      canvas.width=w
      canvas.height=h
      g.font=font
      g.fillStyle='black'
      g.fillText(str,3,(h+m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2)
      const image=canvas.toDataURL('image/png')
      return {image,width:w/fontSize,height:h/fontSize}
    }
    for(const [selector,face,weight] of lines){
      for(const el of d.querySelectorAll<HTMLElement>(selector)){
        const text=el.textContent.trim()
        if(!text||text.length>42||el.childElementCount)continue
        const mask=make(text,face,weight)
        if(!mask)continue
        const name='plate-'+css.length
        const span=d.createElement('span')
        span.textContent=text;span.className='plate '+name
        el.replaceChildren(span)
        const title=el.matches('h1')
        const available=title?22:face==='serif'?36:27
        if(mask.width>available)continue
        const min=mask.width>(title?9:14)?title?990:740:mask.width>10?530:310
        css.push(`@media screen and (forced-colors:none) and (min-width:${min}px){
          .plate.${name}{font:inherit;line-height:inherit;letter-spacing:0;position:relative;display:inline-block;white-space:nowrap;width:${mask.width.toFixed(4)}em;-webkit-text-fill-color:transparent;text-shadow:none;vertical-align:baseline}
          .${name}::after{position:absolute;content:'';width:100%;height:${mask.height.toFixed(4)}em;left:0;top:50%;transform:translateY(-50%);pointer-events:none;background-color:currentColor;mask:url(${mask.image}) center / 100% 100% no-repeat}
        }`)
      }
    }
    if(!css.length)return html
    const sheet=d.createElement('style')
    sheet.textContent='@supports (mask-image:url("data:,")){'+css.join('\n')+'}'
    d.head.appendChild(sheet)
    return '<!doctype html>'+d.documentElement.outerHTML
  }catch{return html}
}
