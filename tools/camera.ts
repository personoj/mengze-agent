import {writeFileSync,mkdirSync,readFileSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import type {Page,Locator} from 'playwright'
import {execFileSync} from 'node:child_process'
import {monitorAudio,startCapture,getSamples} from './monitor-audio.ts'

export type Mark={at:number,message:string}
export type Frame={time:number,name:string}
export async function recordPointer(page:Page){
  await page.addInitScript(()=>{
    window.addEventListener('DOMContentLoaded',()=>{
      const el=document.createElement('div')
      el.style.cssText='pointer-events:none;position:fixed;top:-2px;left:-2px;width:26px;height:28px;z-index:2147483647;display:none;filter:drop-shadow(0 2px 2px #001a1961);will-change:transform'
      el.setAttribute('aria-hidden','true')
      el.innerHTML='<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 28 30"><path d="M1 1.8L4.5 22.7L9.3 17L13.9 25.3L17.6 23.3L13.15 15L21 14Z" fill="#142f2b" stroke="#fff" stroke-width="1.7" stroke-linejoin="round"/></svg>'
      document.body.append(el)
      window.addEventListener('pointermove',e=>{
        el.style.transform='translate3d('+e.clientX+'px,'+e.clientY+'px,0)'
        el.style.display='block'
      },true)
      window.addEventListener('pointerdown',e=>{
        const ring=document.createElement('span')
        ring.setAttribute('aria-hidden','true')
        ring.style.cssText='pointer-events:none;display:block;position:fixed;z-index:2147483646;width:52px;height:52px;border-radius:50%;border:2.5px solid #248169;box-shadow:0 0 0 1.5px #ffffffbb inset,0 0 0 1px #f3fff580'
        ring.style.left=e.clientX-26+'px';ring.style.top=e.clientY-26+'px'
        document.body.append(ring)
        ring.animate([{opacity:1,transform:'scale(.24)'},{opacity:0,transform:'scale(1)'}],{duration:500,easing:'ease-out'}).onfinish=()=>ring.remove()
        el.firstElementChild?.animate([{transform:'scale(.84)'},{transform:'scale(1)'}],{duration:188})
      },true)
    },{once:true})
  })
}
export async function rig(page:Page){
  await monitorAudio(page);await recordPointer(page)
}
export async function shoot(page:Page,root:string,width:number,height:number,quality=93){
  const folder=resolve(root,'frames')
  mkdirSync(folder,{recursive:true})
  const cdp=await page.context().newCDPSession(page)
  const records:Frame[]=[],script:Mark[]=[]
  let t0=0,closed=false
  cdp.on('Page.screencastFrame',frame=>{
    if(closed)return
    void cdp.send('Page.screencastFrameAck',{sessionId:frame.sessionId}).catch(()=>{})
    const time=1000*(frame.metadata.timestamp??Date.now()*.001)
    const name=String(records.length).padStart(6,'0')+'.jpg'
    records.push({time,name})
    writeFileSync(resolve(folder,name),Buffer.from(frame.data,'base64'))
  })
  t0=await page.evaluate(()=>performance.timeOrigin+performance.now())
  await cdp.send('Page.startScreencast',{format:'jpeg',quality,maxWidth:width,maxHeight:height,everyNthFrame:1})
  await page.waitForTimeout(122)
  const start=await startCapture(page)
  t0=await page.evaluate(v=>performance.timeOrigin+v,start)
  async function note(message:string){
    const at=await page.evaluate(()=>performance.now()-window.mzTx)
    script.push({at,message})
    console.log((at/1000).toFixed(2),message)
  }
  async function close(){
    await cdp.send('Page.stopScreencast').catch(()=>{})
    closed=true
    const length=await getSamples(page,resolve(root,'voice.pcm'))
    const list=records.map(f=>({...f,time:f.time-t0}))
    writeFileSync(resolve(root,'reel.json'),JSON.stringify({length,list,script},null,2))
    const fps=1000*list.length/length
    console.log('captured',list.length,'frames',fps.toFixed(1),'mean/s',Math.round(length/1000),'s',list[0]?.time.toFixed(1),'ms start')
    await cdp.detach()
  }
  return {note,close}
}
export function director(page:Page){
  let x=-40,y=-40
  const hold=(ms:number)=>page.waitForTimeout(ms)
  const move=async(a:number,b:number,duration=550)=>{
    if(x<0){x=a;y=b;return page.mouse.move(a,b)}
    const start=performance.now(),dx=a-x,dy=b-y
    let t=0
    for(let i=0;t<1&&i<100;i++){
      t=Math.min(1,(performance.now()-start)/duration)
      const f=t*t*(3-2*t),v=Math.sin(Math.PI*f)*Math.min(Math.abs(dx)+Math.abs(dy),860)*.035
      await page.mouse.move(x+f*dx+v*.35,y+f*dy+v)
      if(t<1)await hold(12)
    }
    x=a;y=b
  }
  const point=async(item:Locator,duration=600,xf=.52,yf=.5)=>{
    await item.waitFor({state:'visible'})
    const rect=await item.boundingBox()
    if(!rect)throw Error('item has no bounds')
    if(rect.y<55||rect.y+rect.height>(page.viewportSize()?.height??900)-8){
      await item.evaluate(el=>el.scrollIntoView({block:'center',behavior:'smooth'}))
      await hold(780)
    }
    const spot=await item.boundingBox()
    if(!spot)throw Error('no item')
    await move(spot.x+spot.width*xf,spot.y+spot.height*yf,duration)
  }
  const press=async(item:Locator,delay=270,duration=570)=>{
    await point(item,duration)
    await hold(delay)
    await item.click({timeout:4500})
  }
  const key=async(name:string,exact=true)=>{
    const overlay=page.getByRole('dialog')
    const scope=await overlay.count()?overlay:page
    return scope.getByRole('button',{name,exact}).first()
  }
  const click=async(name:string,exact=true,delay=245,duration=570)=>press(await key(name,exact),delay,duration)
  const focus=async(name:string,exact=true)=>point(await key(name,exact))
  return {move,hold,press,point,click,key,focus}
}
export function ffmpeg(){
  return process.env.FFMPEG||execFileSync(process.env.PYTHON||'python',['-B','-c','from imageio_ffmpeg import get_ffmpeg_exe; print(get_ffmpeg_exe())'],{windowsHide:true,encoding:'utf8'}).trim()
}
export function cut(root:string,destination:string,startAt=0,finishAt=Infinity,width=1920){
  const {length,list,script}=JSON.parse(readFileSync(resolve(root,'reel.json'),'utf8')) as {length:number,list:Frame[],script:Mark[]}
  const start=Math.max(0,startAt),end=Math.min(length,finishAt)
  const frames=list.filter((f,i)=>f.time<end&&(i+1===list.length||list[i+1].time>start))
  const cmd=['ffconcat version 1.0']
  for(const [i,f] of frames.entries()){
    const t=i?Math.max(start,f.time):start
    const next=frames[i+1]?.time??end
    if(next-t<=0)continue
    cmd.push('file frames/'+f.name,'option framerate 60','duration '+((next-t)/1000).toFixed(5))
  }
  cmd.push('file frames/'+frames.at(-1)!.name,'option framerate 60')
  const index=resolve(root,'sequence.ffconcat')
  writeFileSync(index,cmd.join('\n')+'\n')
  execFileSync(ffmpeg(),['-v','error','-y','-f','concat','-safe','0','-i',index,
    '-ss',String(start/1000),'-f','s16le','-ar','24000','-ac','1','-i',resolve(root,'voice.pcm'),
    '-t',String((end-start)/1000),'-map','0:v','-map','1:a','-vf','fps=30,scale='+width+':-2:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1',
    '-c:v','libx264','-crf','16','-preset','fast','-threads','5','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
    '-c:a','aac','-b:a','112k','-ar','48000','-movflags','+faststart',resolve(destination)],{stdio:'inherit',windowsHide:true})
}
