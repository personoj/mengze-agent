import {useState} from 'react'
import {ChevronDown,Copy,Plus,Search,X} from 'lucide-react'
import {mmdd,time,today,relative} from '../../shared/format.ts'
import {Sheet,Badge} from '../ui.tsx'
import {Type,Prose} from '../Type.tsx'
import {useDesk} from '../store.tsx'
import {ArchiveCover} from './ArchiveCover.tsx'

function updated(at:string){
  const date=today(at)
  return (date.slice(0,4)===today().slice(0,4)?relative(date):date.slice(0,4)+'年'+mmdd(date))+' '+time(at)
}
export function Archive(){
  const {b,boot,create,swap,show,busy}=useDesk()
  const [needle,search]=useState('')
  const [n,more]=useState(6)
  const other=boot.books.filter(x=>x.id!==b.id).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt))
  const match=needle.toLowerCase().trim()
  const candidates=match?other.filter(x=>[x.area,x.name,x.owner,x.latest,...x.industries].some(s=>s.toLocaleLowerCase().includes(match))):other
  const demo=()=>{
    const count=boot.books.filter(book=>book.demo).length
    void create({demo:true,area:'云梦县',name:'云梦县演练 '+(count+1),owner:b.owner})
  }
  const sectors=b.sectors.map(s=>s.name)
  const body=sectors.length<4?sectors.join('　·　'):sectors.slice(0,2).join('　·　')+' 等 '+sectors.length+' 个产业'
  const open=b.actions.filter(t=>t.status==='open').length
  return <Sheet title="地区档案" className="archive" sub="切换或新开一份，原有记录都会保留。">
    <div className="present-register">
      <div className="shelf-stage"><ArchiveCover area={b.area} demo={b.demo} tags={sectors.length} marks={b.diary.length}/></div>
      <div className="shelf-excerpt">
        <div className="shelf-location"><i/><Type>当前档案</Type><Badge tone={b.demo?'gold':''}>{b.demo?'演练':'本地'}</Badge></div>
        <h3><Type>{b.name}</Type></h3>
        <p><Prose>{body}</Prose></p>
        <div className="shelf-count"><b><Type>{b.owner}</Type></b><Type>{b.interviews.length} 次回访</Type><Type>{open} 项待办</Type></div>
      </div>
    </div>
    <div className="shelf-choices">
      <button aria-label="新开演练" disabled={busy} onClick={demo}><span className="shelf-icon"><Copy size={19}/></span>
        <span><b><Type>新开演练</Type></b><small><Type>回到第一个问题</Type></small></span></button>
      <button aria-label="新建地区" disabled={busy} onClick={()=>show({type:'createBook'})}><span className="shelf-icon"><Plus size={22}/></span>
        <span><b><Type>新建地区</Type></b><small><Type>从空白档案开始</Type></small></span></button>
    </div>
    {!!other.length&&<>
      <div className="shelf-divide"><b><Type>切换档案</Type></b><span>{other.length}</span>
        {other.length>=4&&<div className="find-archive">
          <Search size={14}/><input type="text" placeholder="地区、产业或经办人" aria-label="查找地区档案" value={needle} onChange={e=>{search(e.target.value);more(6)}}/>
          {needle&&<button aria-label="清空查找" onClick={()=>search('')}><X size={13}/></button>}
        </div>}
      </div>
      <div className="books">
        {candidates.slice(0,n).map(book=><button key={book.id} className="shelf-option" disabled={busy} onClick={()=>swap(book.id)}>
          <div className="small-archive"><ArchiveCover area={book.area} demo={book.demo} tags={book.industries.length} marks={book.rev} small/></div>
          <div className="shelf-summary">
            <div className="row"><b title={book.name}><Type>{book.name}</Type></b><Badge tone={book.demo?'gold':''}>{book.demo?'演练':'本地'}</Badge><time><Type>{updated(book.updatedAt)}</Type></time></div>
            <p><span><Type>{book.owner}</Type></span><span title={book.latest}><Type>{book.latest}</Type></span></p>
          </div>

        </button>)}
        {!candidates.length&&<p className="no-archive"><Type>没有匹配的档案</Type></p>}
        {candidates.length>n&&<button className="shelf-more" onClick={()=>more(n+8)}><Type>再看 {Math.min(8,candidates.length-n)} 份</Type><ChevronDown size={15}/></button>}
      </div>
    </>}
  </Sheet>
}
