import {ArrowUpRight, ChevronDown} from 'lucide-react'
import type {Model, Overview, WorkspaceActions} from '../types'
import {openModelWorkspace} from '../modelHandoff'
import {num} from '../api'

const featured=['llama3.2:1b','llama3.2:3b','qwen3:4b','mistral']
export function orderModels(models:Model[]) {
  const rank=(m:Model)=>{
    const index=featured.findIndex(tag=>m.name===tag || m.name.startsWith(tag+':'))
    return index>=0?index:m.kind==='chat'?4:5
  }
  return [...models].sort((a,b)=>rank(a)-rank(b)||a.name.localeCompare(b.name))
}

export function ModelConstellation({models,selected,hovered,choose,overview,go}:{
  models:Model[];selected:string;hovered:string|null;choose:(name:string)=>void
  overview?:Overview;go:WorkspaceActions['go']
}) {
  const model=models.find(m=>m.name===(hovered||selected))||models[0]
  if(!model)return <p className="story-description">{overview?.connected?'No local models are installed.':'Waiting for the local model inventory.'}</p>
  const measurement=overview?.reports.filter(r=>r.kind==='benchmark').flatMap(r=>r.summary||[]).find(s=>s.model===model.name&&s.tokens_per_second_mean!=null)
  return <div className="constellation-details" aria-label="Model details">
    <label className="constellation-pick"><span className="sr-only">Explore installed model</span><select aria-label="Explore installed model" value={model.name} onChange={e=>choose(e.target.value)}>
      {models.map(m=><option key={m.name} value={m.name}>{m.name}</option>)}</select><ChevronDown size={15}/></label>
    <dl className="model-facts"><div><dt>Parameters</dt><dd>{model.parameters||'Unknown'}</dd></div><div><dt>On disk</dt><dd>{model.size_bytes!=null?num(model.size_bytes/1e9)+' GB':'Unknown'}</dd></div><div><dt>Precision</dt><dd>{model.quantization||'Unknown'}</dd></div></dl>
    <p className="model-measure">{measurement?`${num(measurement.tokens_per_second_mean)} tok/s in its latest measured benchmark`:'No generation benchmark recorded'}</p>
    {model.kind==='chat'?<div className="model-actions">
      <button onClick={()=>openModelWorkspace(model.name,'AI Playground',go)}>Playground <ArrowUpRight/></button>
      <button data-cursor="Run test" onClick={()=>openModelWorkspace(model.name,'Benchmark Lab',go)}>Benchmark <ArrowUpRight/></button>
      <button disabled={models.filter(m=>m.kind==='chat').length<2} onClick={()=>openModelWorkspace(model.name,'Model Arena',go)}>Compare <ArrowUpRight/></button>
    </div>:<button className="story-action" onClick={()=>go('Document Intelligence')}>Document intelligence <ArrowUpRight size={16}/></button>}
  </div>
}
