import { observe } from './observe.ts'
import { Clips } from './clips.ts'
import { DatabaseSync } from 'node:sqlite'
import { dirname, resolve } from 'node:path'
import { mkdirSync } from 'node:fs'
import { blank, presets, seed } from './seed.ts'
import { ClientError, refresh, execute } from './commands.ts'
import type { Book,BookHead } from '../shared/types.ts'
import type { Command, NewBook } from '../shared/schema.ts'
import { id, now, today } from '../shared/format.ts'

export class Store {
  db:DatabaseSync
  clips=new Clips()
  private shelf=new Map<string,BookHead>()
  constructor(path=resolve('data','mengze.sqlite')){
    if(path!==':memory:') mkdirSync(dirname(path),{recursive:true})
    this.db=new DatabaseSync(path)
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL; PRAGMA busy_timeout=2500;
      CREATE TABLE IF NOT EXISTS books (
        id TEXT PRIMARY KEY, rev INTEGER NOT NULL, name TEXT NOT NULL, area TEXT NOT NULL,
        demo INTEGER NOT NULL, createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL, body TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS audio (
        id TEXT PRIMARY KEY, book TEXT NOT NULL, interview TEXT NOT NULL, pcm BLOB NOT NULL
      );
      CREATE TABLE IF NOT EXISTS checkpoints (
        book TEXT NOT NULL, revision INTEGER NOT NULL, at TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY (book,revision)
      );`)
    if(!this.list().length)this.insert(seed())
  }
  list(){
    const rows=this.db.prepare('SELECT id,rev FROM books ORDER BY createdAt, rowid').all()
    return rows.map(r=>{
      const id=String(r.id)
      const card=this.shelf.get(id)
      if(card&&card.rev===Number(r.rev))return card
      // Book summaries stay on this machine. Only the selected book is
      // loaded into the analysis and conversation context.
      const b=this.read(id)
      const updates=b.diary.filter(d=>d.at>=b.createdAt)
      const last=updates.findLast(d=>!d.title.startsWith('产业观察 · '))??updates.at(-1)
      const cardData:BookHead={id,name:b.name,area:b.area,demo:b.demo,updatedAt:b.updatedAt,owner:b.owner,rev:b.rev,
        industries:b.sectors.map(s=>s.name),
        latest:last?.title??(b.demo?'待核实禾川的可转单量':b.facts.length?'已补入地方资料':'等第一份走访记录'),
        calls:b.interviews.length,open:b.actions.filter(a=>a.status==='open').length}
      this.shelf.set(id,cardData)
      return cardData
    })
  }
  insert(book:Book){
    observe(book,'建立观察基线',book.createdAt)
    this.db.prepare('INSERT INTO books VALUES(?,?,?,?,?,?,?,?)').run(book.id,book.rev,book.name,book.area,Number(book.demo),book.createdAt,book.updatedAt,JSON.stringify(book))
    return book
  }
  create(c:NewBook){
    const b=c.demo?seed(now(),c.name):blank(c.area,c.name,c.owner,{...(c.sector??presets[0]),id:id()})
    b.owner=c.owner
    return this.insert(b)
  }
  read(key?:string,rev?:number){
    const row=this.db.prepare('SELECT body FROM books WHERE id=?').get(key||this.list()[0]?.id)
    if(!row)throw new ClientError('这个地区档案不存在',404)
    const b=JSON.parse(String(row.body)) as Book
    if(rev!=null&&b.rev!==rev)throw new ClientError('记录刚刚有更新。请刷新后核对，再提交本次修改。',409)
    return b
  }
  save(b:Book,withCall=false){
    this.db.exec('BEGIN IMMEDIATE')
    try{
      const consumed=withCall?this.clips.commit(this.db,b.id,b.interviews.at(-1)!):[]
      const prev=b.rev
      const at=now()
      const next={...b,rev:prev+1,updatedAt:at}
      if(prev===1||prev%10===0){
        this.db.prepare('INSERT OR IGNORE INTO checkpoints SELECT id, rev, updatedAt, body FROM books WHERE id=? AND rev=?').run(b.id,prev)
        this.db.prepare('DELETE FROM checkpoints WHERE book=? AND revision < ? AND revision>1').run(b.id,prev-60)
      }
      const result=this.db.prepare('UPDATE books SET body=?,rev=?,updatedAt=? WHERE id=? AND rev=?')
        .run(JSON.stringify(next),next.rev,at,b.id,prev)
      if(!result.changes)throw new ClientError('数据刚刚更新，请刷新后重试',409)
      this.db.exec('COMMIT')
      for(const key of consumed)this.clips.cache.delete(key)
      return next
    }catch(e){this.db.exec('ROLLBACK');throw e}
  }
  state(key?:string){
    const b=this.read(key)
    if(b.asOf===today()&&b.observations?.length)return b
    refresh(b,b.sectors.map(s=>s.id),'跨日核对证据有效期')
    observe(b,b.observations?.length?'跨日核对证据有效期':'建立观察基线')
    return this.save(b)
  }
  change(key:string,rev:number,command:Command){
    const b=this.read(key,rev)
    if(b.asOf!==today()) refresh(b,b.sectors.map(s=>s.id),'跨日核对证据有效期')
    const start=b.diary.length
    execute(b,command)
    const notice=b.diary[start]
    const cause=notice?notice.title+'。'+notice.detail:'维护产业档案'
    observe(b,cause)
    return this.save(b,command.type==='record'&&!!command.call)
  }
  close(){this.clips.dispose();this.db.close()}
}
