import { readFileSync,writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
const source=readFileSync('public/ze.svg','utf8')
const svg=source.replace('#086258','url(#lake)').replace(' <rect',`
 <defs>
   <linearGradient id="lake" x1=".15" y1="0" x2=".64" y2="1">
     <stop stop-color="#2a8979"/><stop offset=".59" stop-color="#086258"/><stop offset="1" stop-color="#04483f"/>
   </linearGradient>
 </defs>
 <rect`)
const browser=await chromium.launch()
const page=await browser.newPage({viewport:{width:320,height:320}})
const sizes=[16,20,24,32,40,48,64,96,128,256]
const head=Buffer.alloc(6+sizes.length*16)
head.writeUInt16LE(1,2);head.writeUInt16LE(sizes.length,4)
const frames:Buffer[]=[head]
let offset=head.length
try{
 await page.setContent('<!doctype html><body style="margin:0;background:none">'+svg+'</body>')
 for(const [i,k]of sizes.entries()){
  const image=page.locator('svg')
  await image.evaluate((svg,k)=>{svg.setAttribute('width',String(k));svg.setAttribute('height',String(k))},k)
  const data=await image.screenshot({omitBackground:true})
  const p=6+16*i
  head[p]=head[p+1]=k%256;head.writeUInt16LE(1,p+4);head.writeUInt16LE(32,p+6)
  head.writeUInt32LE(data.length,p+8);head.writeUInt32LE(offset,p+12)
  frames.push(data);offset+=data.length
 }
 writeFileSync('launcher/mengze.ico',Buffer.concat(frames))
}finally{await browser.close()}
