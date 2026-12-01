import {useEffect,useState} from 'react'
import {ArrowUpRight,Archive,Layers3,ScanLine} from 'lucide-react'
import {api,errorMessage,when} from './api'
import {Empty,ErrorBox,Loading,useLoad} from './ui'
import type {Report} from './types'
import ReportView from './ReportView'
import {ModelHistory} from './ResearchPlots'
import './labs-aura.css'

export default function Reports({initialId,setId}:{initialId:string;setId:(id:string)=>void}) {
  const {data,error}=useLoad(()=>api<Report[]>('/reports'),'reports')
  const [kind,setKind]=useState(''),[detail,setDetail]=useState<Report>(),[err,setError]=useState('')
  useEffect(()=>{
    setDetail(undefined);setError('')
    if(!initialId)return
    let active=true
    api<Report>('/reports/'+initialId).then(r=>{if(active)setDetail(r)}).catch(e=>{if(active)setError(errorMessage(e))})
    return()=>{active=false}
  },[initialId])
  const filtered=data?.filter(r=>!kind||r.kind===kind)??[]
  const names=[...new Set(filtered.flatMap(r=>r.models))]
  return <div className="research-workspace archive-workspace"><ErrorBox message={error||err}/>
    <section className="lab-panel report-archive"><header><div><span className="lab-kicker"><Archive size={14}/>Local records</span><h2>Report archive</h2></div>
      <select aria-label="Filter report type" value={kind} onChange={e=>setKind(e.target.value)}><option value="">All experiments</option>{[...new Set(data?.map(r=>r.kind))].map(k=><option key={k}>{k}</option>)}</select></header>
      {data&&<div className="archive-totals"><div><Archive/><b>{filtered.length}</b><small>Reports</small></div><div><ScanLine/><b>{filtered.reduce((n,r)=>n+r.total,0)}</b><small>Recorded trials</small></div><div><Layers3/><b>{names.length}</b><small>Model tags</small></div></div>}
      {!data&&!error?<Loading/>:filtered.length===0?<Empty>No matching reports.</Empty>:<div className="report-list">{filtered.map(r=><button key={r.id} className={r.id===initialId?'active':''} onClick={()=>setId(r.id)}><i className={'archive-mark '+r.kind}/><span><b>{r.kind[0].toUpperCase()+r.kind.slice(1)}</b><small>{r.models.join(', ')}</small></span><time>{when(r.created_at)}</time><span className="count">{r.status}</span><ArrowUpRight size={14}/></button>)}</div>}
    </section>
    {detail?<ReportView key={detail.id} report={detail}/>:initialId&&!err?<Loading/>:null}
    {filtered.some(r=>r.summary.length>0)&&<ModelHistory reports={filtered}/>}
  </div>
}
