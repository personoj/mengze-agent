import {readFileSync,writeFileSync}from'node:fs'
import assert from'node:assert/strict'
import {createHash}from'node:crypto'
import {join,resolve}from'node:path'
import {council}from'../shared/council.ts'
import {assess}from'../shared/analysis.ts'
import type {Boot} from '../shared/types.ts'

const name=process.argv[2]
assert.match(name,/^[a-z0-9-]+$/)
const src=resolve('tmp/feature',name)
const ref=JSON.parse(readFileSync(join(src,'verification.json'),'utf8'))
const api='http://127.0.0.1:12425/api/'
const book=((await(await fetch(api+'state?book='+ref.id)).json())as Boot).book
assert.equal(book.id,ref.id)
assert.equal(book.rev,ref.rev)
const hash=(buf:Buffer|string)=>createHash('sha256').update(buf).digest('hex')
const heard=book.interviews.at(-1)!
assert.ok(heard.lines.length>=4)
const hashes=[]
for(const [i,line] of heard.lines.entries()){
 assert.equal(line.kind,'live')
 assert.ok(line.clip)
 const url=api+'clip?book='+book.id+'&clip='+line.clip
 const response=await fetch(url)
 assert.equal(response.status,200)
 const saved=Buffer.from(await response.arrayBuffer())
 const recorded=readFileSync(join(src,'answer'+i+'.wav'))
 assert.equal(hash(saved),hash(recorded))
 const partial=await fetch(url,{headers:{Range:'bytes=44-500'}})
 assert.equal(partial.status,206)
 assert.deepEqual(Buffer.from(await partial.arrayBuffer()),recorded.subarray(44,501))
 hashes.push(hash(saved))
}
const order=council(book).order
const review=assess(book,'pack')
const line=book.inquiries.find(i=>i.id==='pack-case')!
assert.deepEqual(line.versions.map(v=>[v.load,v.verdict]),ref.verdict)
assert.deepEqual(order,ref.priorities)
assert.equal(review.result?.outcome?.days,6)
const data={digest:hash(JSON.stringify(book)),hashes,order,decision:line.versions.map(v=>v.load),revision:book.rev}
const snapshot=join(src,'live-check.json')
if(process.argv.includes('before'))writeFileSync(snapshot,JSON.stringify(data,null,2))
else assert.deepEqual(data,JSON.parse(readFileSync(snapshot,'utf8')))
console.log('book',data.revision,data.decision,'priority',order,'voices',hashes.length,'byte-identical incl. range requests')
