export function errorMessage(error:unknown) {
  return error instanceof Error ? error.message : String(error)
}

export async function responseError(response: Response) {
  try {
    const body = await response.json()
    if (typeof body.detail === 'string') return body.detail
    if (Array.isArray(body.detail)) return body.detail.map((e:{loc?:string[];msg?:string})=>[e.loc?.slice(1).join('.'),e.msg].filter(Boolean).join(': ')).join('; ')
  } catch { /* Proxies may return a plain text response. */ }
  return `Request failed (${response.status})`
}

export async function api<T>(path:string, init:RequestInit = {}):Promise<T> {
  const response = await fetch('/api'+path, { ...init, headers:{...(typeof init.body==='string'?{'Content-Type':'application/json'}:{}),...init.headers} })
  if (!response.ok) throw new Error(await responseError(response))
  return response.status===204 ? undefined as T : response.json()
}
export function post<T>(path:string, body:unknown) {
  return api<T>(path,{method:'POST',body:JSON.stringify(body)})
}
export type UsageEvent = {type:'usage';tokens:number;received_tokens_per_second:number|null}
export type StreamEvent = UsageEvent|{type:'text';text:string}|{type:'done';metrics:import('./types').Generation}|{type:'error';error:string}
export async function readStream(stream:ReadableStream<Uint8Array>, event:(value:StreamEvent)=>void) {
  const reader = stream.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  let finished = false
  function parse(line:string) {
    if (!line.trim()) return
    const item = JSON.parse(line) as StreamEvent
    if (item.type==='error') throw new Error(item.error)
    if (item.type==='done') finished=true
    event(item)
  }
  try {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      buffer += decoder.decode(chunk.value, {stream:true})
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) parse(line)
    }
    parse(buffer + decoder.decode())
    if (!finished) throw new Error('The local stream ended before completion.')
  } finally { await reader.cancel().catch(()=>undefined); reader.releaseLock() }
}
export function num(value:unknown, digits=1) { return typeof value==='number' && Number.isFinite(value)?value.toLocaleString(undefined,{maximumFractionDigits:digits}):'—' }
export function pct(value:unknown) { return typeof value==='number' ? num(value*100,0)+'%' : '—' }
export function when(value?:string) {
  if (!value) return ''
  const date = new Date(value)
  return Number.isNaN(date.valueOf())?'':date.toLocaleString(undefined,{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'})
}


