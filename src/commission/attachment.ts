/** Read only the document body, locally. No relationships, macros, styles,
 * media, external links, comments or tracked deletions are executed or sent. */
const limit=8*1024*1024
const utf=new TextDecoder('utf-8',{fatal:true})
async function documentBody(buffer:ArrayBuffer){
 const v=new DataView(buffer)
 const short=(n:number)=>v.getUint16(n,true),long=(n:number)=>v.getUint32(n,true)
 let end=buffer.byteLength-22
 while(end>=0&&end>buffer.byteLength-65562&&long(end)!==0x06054b50)end--
 if(end<0||long(end)!==0x06054b50)throw Error('没有找到 Word 正文。请另存为 DOCX，或粘贴原话。')
 const start=long(end+16),count=short(end+10)
 if(count>2200||start>=end)throw Error('文件结构过于复杂。请选取走访正文，另存为文本。')
 let index=start
 for(let i=0;i<count&&index+46<=end;i++){
   if(long(index)!==0x02014b50)break
   const n=short(index+28),meta=short(index+30),note=short(index+32)
   const path=utf.decode(new Uint8Array(buffer,index+46,n))
   if(path==='word/document.xml'){
     const method=short(index+10),bytes=long(index+20),size=long(index+24),at=long(index+42)
     if(short(index+8)&1)throw Error('不能读取加密文件。请粘贴已脱敏的纪要原文。')
     if(bytes>limit||size>limit||at+30>=index||long(at)!==0x04034b50)break
     const offset=at+30+short(at+26)+short(at+28)
     if(offset+bytes>start)break
     let body=buffer.slice(offset,offset+bytes)
     if(method===8){
       const reader=new Blob([body]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
       const output=new Uint8Array(size)
       let written=0
       for(;;){
         const {value,done}=await reader.read()
         if(done)break
         if(written+value.length>size){void reader.cancel();throw Error('文件大小异常，请直接粘贴纪要。')}
         output.set(value,written);written+=value.length
       }
       if(written!==size)break
       body=output.buffer
     }else if(method!==0)break
     const markup=utf.decode(body)
     if(/<!DOCTYPE|<!ENTITY/i.test(markup))break
     const xml=new DOMParser().parseFromString(markup,'application/xml')
     const lines=Array.from(xml.getElementsByTagNameNS('*','p')).map(p=>Array.from(p.getElementsByTagNameNS('*','t')).filter(t=>!t.closest('del')).map(t=>t.textContent??'').join('').trim())
     return lines.filter(Boolean).join('\n')
   }
   index+=46+n+meta+note
 }
 throw Error('没有找到可读取的 Word 正文。请粘贴与订单有关的原话。')
}
export const allowed='.txt,.md,.csv,.docx'
export async function readAttachment(file:File){
 const name=file.name.trim()
 const suffix=name.toLowerCase().match(/\.[a-z0-9]+$/)?.[0]
 if(/apikey|credential|[密秘]钥|口令|password/i.test(name))throw Error('请移除凭据，只选取走访纪要。')
 if(!suffix||!allowed.split(',').includes(suffix))throw Error('请使用 DOCX、TXT、CSV 或 Markdown 纪要。')
 if(file.size>limit)throw Error('请选取不超过 8 MB 的走访纪要。')
 const buf=await file.arrayBuffer()
 let raw=''
 if(suffix==='.docx')raw=await documentBody(buf)
 else{
   try{raw=utf.decode(buf)}catch{raw=new TextDecoder('gb18030').decode(buf)}
 }
 const text=raw.replace(/\u0000/g,'').replace(/\r\n?/g,'\n').replace(/^\s*[\uFEFF]/,'').trim()
 if(!text)throw Error('没读到正文。请直接粘贴走访原话。')
 if(/(?:sk-[\w.-]{12,}|api\s*[-_]?key\s*[=:：]|AccessKeySecret|-----BEGIN .*PRIVATE KEY)/i.test(text))throw Error('材料里可能包含访问凭据。请先移除凭据。')
 if(text.length>2150)throw Error('这份材料较长，请粘贴与这家企业有关的原话。')
 return {name:name.slice(0,135),text}
}
