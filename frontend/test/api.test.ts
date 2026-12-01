import test from 'node:test'
import assert from 'node:assert/strict'
import {num,pct,readStream,responseError} from '../src/api.ts'
function body(...parts:string[]){return new ReadableStream<Uint8Array>({start(c){for(const part of parts)c.enqueue(new TextEncoder().encode(part));c.close()}})}
test('missing metrics remain unavailable and zero stays measurable',()=>{assert.equal(num(null),'—');assert.equal(num(0),'0');assert.equal(pct(.5),'50%')})
test('stream handles split JSON records and final line without newline',async()=>{const events:unknown[]=[];await readStream(body('{"type":"te','xt","text":"hi"}\n','{"type":"done","metrics":{}}'),e=>events.push(e));assert.equal(events.length,2)})
test('an interrupted response fails explicitly',async()=>{await assert.rejects(readStream(body('{"type":"text","text":"hi"}\n'),()=>{}),/before completion/)})
test('server stream errors propagate',async()=>{await assert.rejects(readStream(body('{"type":"error","error":"Out of memory"}\n'),()=>{}),/Out of memory/)})
test('FastAPI validation reports include the field name',async()=>{const res=Response.json({detail:[{loc:['body','num_ctx'],msg:'Too small'}]},{status:422});assert.equal(await responseError(res),'num_ctx: Too small')})

test('stream preserves measured usage between text and terminal counters',async()=>{
 const values:unknown[]=[]
 await readStream(body('{"type":"text","text":"hi"}\n','{"type":"usage","tokens":2,"received_tokens_per_second":8.5}\n','{"type":"done","metrics":{"tokens_generated":3}}'),e=>values.push(e))
 assert.deepEqual(values,[{type:'text',text:'hi'},{type:'usage',tokens:2,received_tokens_per_second:8.5},{type:'done',metrics:{tokens_generated:3}}])
})
