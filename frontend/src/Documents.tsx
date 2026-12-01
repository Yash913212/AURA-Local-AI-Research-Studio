import {useEffect, useRef, useState} from 'react'
import {BookOpen, Check, ChevronDown, FileText, Fingerprint, Library, LoaderCircle, ScanLine, Send, Trash2, Upload} from 'lucide-react'
import {api, errorMessage, post} from './api'
import type {DocumentEntry, Model, Source} from './types'
import {ErrorBox, Field, Loading} from './ui'
import Markdown from './Markdown'
import {useAura} from './aura'
import './workspaces-aura.css'

type Operation = 'upload' | 'processing' | 'asking' | 'deleting' | ''
type Answer = {answer: string; sources: Source[]}
export default function Documents({models,notify}:{models:Model[];notify:(s:string)=>void}) {
  const [docs,setDocs]=useState<DocumentEntry[]>([]), [chosen,setChosen]=useState<string[]>([])
  const [model,setModel]=useState(''), [question,setQuestion]=useState(''), [answer,setAnswer]=useState<Answer>()
  const [busy,setBusy]=useState<Operation>(''), [error,setError]=useState(''), [loading,setLoading]=useState(true)
  const [remove,setRemove]=useState(''), [dragging,setDragging]=useState(false), [uploadPercent,setUploadPercent]=useState<number|null>(null)
  const file=useRef<HTMLInputElement>(null), active=useRef(true), dragDepth=useRef(0), uploading=useRef(false)
  const {signal,selectModel}=useAura()
  const stopUpload=useRef<XMLHttpRequest|null>(null)
  const chats=models.filter(m=>m.kind==='chat').sort((a,b)=>(a.size_bytes??Infinity)-(b.size_bytes??Infinity))
  const selected=chats.some(m=>m.name===model)?model:chats[0]?.name??''
  const embed=models.find(m=>m.name==='nomic-embed-text:latest'&&m.kind==='embedding')
  useEffect(()=>{if(selected)selectModel(selected)},[selected,selectModel])
  async function reload(){const items=await api<DocumentEntry[]>('/documents');if(active.current)setDocs(items)}
  useEffect(()=>{active.current=true;reload().catch(e=>{if(active.current)setError(errorMessage(e))}).finally(()=>{if(active.current)setLoading(false)});return()=>{active.current=false;stopUpload.current?.abort()}},[])
  async function upload(f:File){
    if(busy||uploading.current)return
    setError('')
    if(!embed){setError('Install the local embedding model before indexing documents.');return}
    if(!/\.(pdf|txt)$/i.test(f.name)||f.size>8*1024*1024){setError('Choose a PDF or TXT file up to 8 MiB.');return}
    setBusy('upload');uploading.current=true;setUploadPercent(null)
    try{
      const data=new FormData(); data.append('file',f)
      await new Promise<void>((resolve,reject)=>{
        const xhr=new XMLHttpRequest()
        stopUpload.current=xhr
        xhr.open('POST','/api/documents')
        xhr.responseType='json'
        xhr.upload.onprogress=e=>{if(active.current&&e.lengthComputable)setUploadPercent(Math.round(100*e.loaded/e.total))}
        xhr.upload.onload=()=>{if(active.current)setBusy('processing')}
        xhr.onerror=()=>reject(new Error('Could not reach the local document service.'))
        xhr.onabort=()=>reject(new Error('Upload interrupted.'))
        xhr.onload=()=>{if(xhr.status>=200&&xhr.status<300)resolve();else reject(new Error(typeof xhr.response?.detail==='string'?xhr.response.detail:'Document indexing failed (HTTP '+xhr.status+').'))}
        xhr.send(data)
      })
      if(active.current){await reload();notify('Document indexed')}
    }catch(e){if(active.current){setError(errorMessage(e));signal('error')}}
    finally{stopUpload.current=null;uploading.current=false;if(active.current){setBusy('');setUploadPercent(null);if(file.current)file.current.value=''}}
  }
  async function erase(id:string){setBusy('deleting');setError('');try{await api('/documents/'+id,{method:'DELETE'});if(active.current){setChosen(c=>c.filter(x=>x!==id));setAnswer(undefined);await reload();notify('Document and vectors deleted')}}catch(e){if(active.current)setError(errorMessage(e))}finally{if(active.current){setRemove('');setBusy('')}}}
  async function ask(){
    setBusy('asking');setError('');setAnswer(undefined);signal('thinking',{model:selected})
    try{const result=await post<Answer>('/documents/ask',{model:selected,question,...chosen.length?{document_ids:chosen}:{}});if(active.current){setAnswer(result);signal('completed',{model:selected})}}
    catch(e){if(active.current){setError(errorMessage(e));signal('error',{model:selected})}}
    finally{if(active.current)setBusy('')}
  }
  return <div className="aw-documents"><ErrorBox message={error}/><div className="aw-doc-grid"><section className="aw-pane aw-library">
    <header className="aw-pane-head"><h2><Library size={17}/>Local document library</h2><span className="aw-count">{docs.length} {docs.length===1?'file':'files'}</span></header>
    <div className="aw-doc-body"><div className={'aw-dropzone '+(dragging?'over':'')}
      onDragEnter={e=>{e.preventDefault();dragDepth.current++;setDragging(true)}} onDragOver={e=>{e.preventDefault();e.dataTransfer.dropEffect=embed&&!busy?'copy':'none'}}
      onDragLeave={e=>{e.preventDefault();if(--dragDepth.current<=0)setDragging(false)}}
      onDrop={e=>{e.preventDefault();dragDepth.current=0;setDragging(false);const files=e.dataTransfer.files;if(files.length>1){setError('Index one document at a time.');return}if(files[0])void upload(files[0])}}>
      <div className="aw-upload-art" aria-hidden="true"><FileText size={40}/><span><Upload size={13}/></span></div>
      <h3>{busy==='processing'?'Indexing document locally':busy==='upload'?'Transferring document':'Drop a document here'}</h3>
      <p>PDF or TXT · up to 8 MiB</p><input className="sr-only" tabIndex={-1} type="file" aria-label="Upload a PDF or TXT file" ref={file} accept=".pdf,.txt" onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f)}}/>
      <button className="secondary compact" disabled={!embed||!!busy} onClick={()=>file.current?.click()}><Upload size={13}/>Upload file</button>
      {busy==='upload'&&<progress aria-label="File transfer" value={uploadPercent??undefined} max={100}/>}
      {busy==='processing'&&<span role="status" className="aw-caption"><LoaderCircle size={14} className="spin"/>Extracting passages and embedding</span>}
    </div>
    {!embed&&<div className="notice">Document indexing requires the installed nomic-embed-text:latest model.</div>}
    <div className="aw-embedding"><Fingerprint size={14}/><span>Embedding model</span><code>{embed?.name||'Unavailable'}</code></div>
    {loading?<Loading/>:docs.length>0&&<div className="aw-file-list">{docs.map(d=><div className={'aw-file '+(chosen.includes(d.id)?'chosen':'')} key={d.id}>
      <label><input type="checkbox" disabled={!!busy} checked={chosen.includes(d.id)} onChange={e=>setChosen(prev=>e.target.checked?[...prev,d.id]:prev.filter(x=>x!==d.id))}/><FileText size={17}/><span><b>{d.name}</b><small>{d.chunks} {d.chunks===1?'passage':'passages'}</small></span></label>
      {remove===d.id?<div className="aw-controls"><button className="text-button" disabled={!!busy} onClick={()=>erase(d.id)}>Delete file and vectors</button><button className="text-button" onClick={()=>setRemove('')}>Cancel</button></div>:<button className="icon-btn" aria-label={'Delete '+d.name} disabled={!!busy} onClick={()=>setRemove(d.id)}><Trash2 size={14}/></button>}</div>)}</div>}
    </div></section>
    <section className="aw-pane aw-doc-query"><header className="aw-pane-head"><h2><ScanLine size={17}/>Ask your documents</h2></header><form className="aw-doc-body" onSubmit={e=>{e.preventDefault();ask()}}>
      <Field label="Answer model"><select value={selected} disabled={!!busy} onChange={e=>setModel(e.target.value)}>{!chats.length&&<option value="">No chat model available</option>}{chats.map(m=><option key={m.name}>{m.name}</option>)}</select></Field>
      <Field label={chosen.length?'Question · '+chosen.length+' selected documents':'Question · all documents'}><textarea rows={4} required maxLength={24000} value={question} onChange={e=>setQuestion(e.target.value)} placeholder="Ask a question about your sources…"/></Field>
      <button className="primary" disabled={!!busy||!embed||!docs.length||!question.trim()||!selected}>{busy==='asking'?<LoaderCircle className="spin" size={14}/>:<Send size={14}/>}Ask question</button>
      {busy==='asking'&&<p className="aw-note" role="status">Retrieving passages and generating a grounded answer…</p>}
    </form></section></div>
    {answer&&<section className="aw-pane aw-grounded"><header className="aw-pane-head"><h2><Check size={17}/>Grounded answer</h2></header><div className="aw-doc-body"><Markdown text={answer.answer}/><h3><BookOpen size={15}/>Retrieved sources</h3><div className="aw-source-list">{answer.sources.map((s,i)=><details className="aw-source" key={i}><summary><b>[{i+1}] {s.name}</b><span>{s.page?'Page '+s.page+' · ':''}Passage {s.chunk}</span><ChevronDown size={14}/></summary><p>{s.text}</p></details>)}</div></div></section>}
  </div>
}
