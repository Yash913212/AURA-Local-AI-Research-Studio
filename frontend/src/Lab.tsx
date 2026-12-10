import {lazy, Suspense, useEffect, useMemo, useRef, useState} from 'react'
import type {CSSProperties} from 'react'
import {Activity, ArrowDownRight, ArrowUpRight, Box, Check, ChevronDown, CircuitBoard, Diamond, Gauge, Hexagon, Layers3, Orbit, Play, Radio, SlidersHorizontal} from 'lucide-react'
import {api, errorMessage, num, pct, post, when} from './api'
import {useAura} from './aura'
import type {Job, LabKind, LabPage, Metrics, Model, Report, Trial} from './types'
import {Empty, ErrorBox, Field} from './ui'
import ReportView from './ReportView'
import {finite, ModelHistory, ResearchPlot} from './ResearchPlots'
import './labs-aura.css'

const Core = lazy(()=>import('./Core'))
type Props = {page:LabPage;kind:LabKind;models:Model[];initialModel?:string;busy:boolean;history?:Metrics[];refresh:()=>void;openReport:(id:string)=>void}
type Sample = {trial:number; row:Trial}

const label:Record<LabKind,string> = {benchmark:'Inference performance',comparison:'Model selection',temperature:'Sampling schedule',reliability:'Schema validation',quantization:'Weight precision'}
const brief:Record<LabKind,string> = {
  benchmark:'Measure first-token delay, throughput and resource use on a shared prompt set.',
  comparison:'Compare installed models on identical instruction, reasoning, code and schema tasks.',
  temperature:'Repeat the same inputs across sampling temperatures and inspect the resulting outputs.',
  reliability:'Validate structured outputs and inspect the evidence from each corrective attempt.',
  quantization:'Compare different weight encodings only when the underlying checkpoint matches.',
}
const temperatures = [0,.3,.5,.7,1]
const pointHistoryKey='aura.temperature.point-reports'
function pointReportIds():string[] {
  try {
    const stored:unknown=JSON.parse(localStorage.getItem(pointHistoryKey)??'[]')
    return Array.isArray(stored)?stored.filter((id):id is string=>typeof id==='string'):[]
  }catch{return []}
}
function belongsToLab(report:Report, kind:LabKind, points:string[]) {
  return report.kind===kind || (kind==='temperature'&&points.includes(report.id))
}
const atLeastTwo = (kind:LabKind)=>['temperature','comparison','quantization'].includes(kind)
function lastSpeed(reports:Report[], name:string) {
  for (const report of reports) {
    const candidate = report.summary.find(s=>s.model===name)
    if (candidate && finite(candidate.tokens_per_second_mean)!==null) return candidate.tokens_per_second_mean
  }
  return null
}

function ModelGlyph({name}:{name:string}) {
  const models=[Orbit,Diamond,Hexagon,Box]
  const seed=Array.from(name).reduce((hash,char)=>(hash*31+char.charCodeAt(0))>>>0,0)
  const Glyph=models[seed%models.length]
  return <Glyph size={20} aria-hidden="true"/>
}
function Instrument({kind, report, candidates, chosen, point, single, job}:{kind:LabKind;report?:Report;candidates:Model[];chosen:string[];point:number;single:boolean;job?:Job}) {
  const active=job?.status==='running'
  if (kind==='comparison') return <section className="lab-instrument arena-preview"><div className="lab-instrument-head"><Layers3 size={16}/><span>Comparison field</span></div>
    <div className="arena-lineup">{chosen.length ? chosen.map(name=><div key={name}><ModelGlyph name={name}/><strong>{name}</strong><small>{candidates.find(m=>m.name===name)?.parameters||'Parameters unavailable'}</small></div>) : <span>Choose two or more models.</span>}</div></section>
  if (kind==='temperature') {
    const measured=active?job.latest?.temperature:undefined
    const marker=measured??(single?point:undefined)
    return <section className="lab-instrument temperature-instrument"><div className="lab-instrument-head"><Activity size={16}/><span>{single?'Selected temperature':'Sweep temperatures'}</span></div>
      <div className="heat-track" aria-hidden="true">{marker!==undefined&&<i style={{left:(marker*100)+'%'}}/>}</div><div className="heat-values"><span>0.0</span><span>0.5</span><span>1.0</span></div><small>{measured!==undefined?'Latest observed trial · T '+measured.toFixed(1):single?'Selected sampling point · '+point.toFixed(1):'Sampling points · '+temperatures.map(t=>t.toFixed(1)).join(' / ')}</small></section>
  }
  if (kind==='quantization') {
    const variants=candidates.filter(m=>chosen.includes(m.name)),maximum=Math.max(1,...candidates.map(m=>m.size_bytes??0))
    return <section className="lab-instrument quant-instrument"><div className="lab-instrument-head"><CircuitBoard size={16}/><span>Local weight footprints</span></div>
      <div className="weight-footprints">{variants.map(m=><div key={m.name}><div><strong>{m.name}</strong><small>{m.quantization||'Unknown format'} · {num(m.size_bytes==null?null:m.size_bytes/2**30,2)} GiB</small></div><i style={{width:((m.size_bytes??0)/maximum*100)+'%'}}/></div>)}</div>{!variants.length&&<small>Select a model to inspect its disk footprint.</small>}</section>
  }
  if (kind==='reliability') { const s=report?.summary[0]
    return <section className="lab-instrument"><div className="lab-instrument-head"><Radio size={16}/><span>Latest compliance</span></div><div className="lab-readout">{pct(s?.schema_compliance)}</div><small>{s?s.model+' · '+s.trials+' trials':'Awaiting a measured report'}</small></section>
  }
  const metric = report?.summary[0]
  return <section className="lab-instrument bench-instrument"><div className="lab-instrument-head"><Gauge size={16}/><span>{active?'Latest trial speed':'Last recorded speed'}</span></div><div className="lab-readout">{num(active?job.latest?.tokens_per_second:metric?.tokens_per_second_mean)} <small>tok/s</small></div><small>{active?(job.completed+' / '+(job.total||'—')+' trials · '+(job.latest?.model??'Awaiting first trial')):metric?metric.model:'No benchmark recorded'}</small></section>
}

function LiveJob({job,samples,history,openReport}:{job:Job;samples:Sample[];history:Metrics[];openReport:(id:string)=>void}) {
  const [channel,setChannel]=useState('speed')
  const options = ['speed','latency','CPU','RAM','GPU']
  const labels:Record<string,string>={speed:'Generation speed (tok/s)',latency:'Response latency (s)',CPU:'System CPU (%)',RAM:'System RAM (%)',GPU:'Device VRAM (GiB)'}
  const metric=(v:Metrics)=>channel==='CPU'?v.cpu_percent:channel==='RAM'?v.ram_percent:v.gpu_used_mb==null?null:v.gpu_used_mb/1024
  const jobPlot = channel==='speed'||channel==='latency'
  const points=jobPlot ? samples.map(s=>({x:s.trial,y:channel==='speed'?s.row.tokens_per_second:s.row.latency})) : history.map((v,i)=>({x:i+1,y:metric(v)}))
  const ratio = job.total ? Math.min(1,job.completed/job.total) : 0
  return <section className={'lab-panel lab-monitor '+job.status}><header><div><span className="lab-kicker">Local experiment</span><h2>{job.status==='completed'?'Experiment complete':job.status==='failed'?'Experiment failed':'Experiment progress'}</h2></div><div className="progress-orbit">
    <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="19"/><circle className="arc" cx="24" cy="24" r="19" pathLength="100" strokeDasharray={ratio*100+' 100'}/></svg>
    <strong>{job.total?pct(ratio):'—'}</strong></div></header>
    <progress aria-label="Completed trials" value={job.completed} max={job.total||1}/><p className="lab-caption">{job.completed} / {job.total || '—'} trials · {job.message}</p>
    <div className="monitor-grid"><div><div className="lab-tabs" aria-label="Telemetry channel">{options.map(o=><button type="button" aria-pressed={o===channel} key={o} onClick={()=>setChannel(o)}>{o}</button>)}</div>
    <ResearchPlot points={points} label={labels[channel]} live small/><small>{jobPlot?'Reported trial number':'Recent host samples'} · {labels[channel]}</small></div>
    <div className="lab-timeline"><h3>Observed trials</h3>{samples.length===0?<small>Waiting for the first reported trial.</small>:samples.slice(-4).reverse().map(s=><div key={s.trial}><i/><span><b>{s.row.model}</b><small>Trial {s.trial} · {s.row.success?num(s.row.latency)+' s':'Failed'}</small></span></div>)}</div></div>
    {job.report_id&&<button type="button" className="text-button" onClick={()=>openReport(job.report_id!)}>Open saved report <ArrowUpRight size={15}/></button>}</section>
}

export default function Lab(props:Props) { return <LabForm key={props.kind} {...props}/> }

function LabForm({kind,models,initialModel,busy,history=[],refresh,openReport}:Props) {
  const aura=useAura()
  const services=useRef({signal:aura.signal,refresh})
  services.current={signal:aura.signal,refresh}
  const [selected,setSelected]=useState<string[]|null>(null)
  const candidates=useMemo(()=>models.filter(m=>m.kind==='chat').sort((a,b)=>(a.size_bytes??Infinity)-(b.size_bytes??Infinity)),[models])
  const names=candidates.map(m=>m.name)
  const defaults=initialModel
    ? names.includes(initialModel)?[initialModel,...(kind==='comparison'?names.filter(n=>n!==initialModel).slice(0,1):[])]:[]
    : names.slice(0,kind==='quantization'?names.length:kind==='comparison'?2:1)
  const chosen=(selected??defaults).filter(n=>names.includes(n))
  const [count,setCount]=useState(5), [reps,setReps]=useState(atLeastTwo(kind)?2:1), [warmups,setWarmups]=useState(1)
  const [temperature,setTemperature]=useState(0), [maxTokens,setMaxTokens]=useState(1024), [ctx,setCtx]=useState(4096)
  const [start,setStart]=useState('warm'), [custom,setCustom]=useState(''), [schema,setSchema]=useState(''), [single,setSingle]=useState(false)
  const [jobId,setJobId]=useState(()=>sessionStorage.getItem('job-'+kind)??''), [job,setJob]=useState<Job>(), [submitting,setSubmitting]=useState(false)
  const [error,setError]=useState(''), [report,setReport]=useState<Report>(), [archive,setArchive]=useState<Report[]>([]), [samples,setSamples]=useState<Sample[]>([])
  const [reportVersion,setReportVersion]=useState(0)
  const working=!!jobId&&(!job||job.status==='running'), locked=submitting||working
  const mounted=useRef(true)
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false}},[])

  useEffect(()=>{
    let active=true
    async function load() {
      const records=await api<Report[]>('/reports')
      if(!active)return
      setArchive(records)
      if(reportVersion===0){
        const pointIds=pointReportIds()
        const latest=records.find(r=>belongsToLab(r,kind,pointIds))
        if(latest){const current=await api<Report>('/reports/'+latest.id);if(active)setReport(current)}
      }
    }
    load().catch(e=>{if(active)setError(errorMessage(e))})
    return()=>{active=false}
  },[kind,reportVersion])

  useEffect(()=>{
    if(!jobId)return
    let active=true
    let timer:ReturnType<typeof setTimeout>
    async function poll(){
      if(!active)return
      try {
        const current=await api<Job>('/jobs/'+jobId)
        if(!active)return
        setJob(current)
        if(current.latest){const row=current.latest;setSamples(values=>values.at(-1)?.trial===current.completed?values:[...values.slice(-119),{trial:current.completed,row}])}
        if(current.status==='running'){
          services.current.signal('benchmarking',{progress:current.total?current.completed/current.total:null,model:current.latest?.model})
          timer=setTimeout(poll,document.hidden?4500:850)
        } else {
          sessionStorage.removeItem('job-'+kind)
          services.current.signal(current.status==='failed'?'error':'completed',{progress:current.total?current.completed/current.total:null,model:current.latest?.model})
          if(current.error)setError(current.error)
          if(current.report_id){
            const result=await api<Report>('/reports/'+current.report_id)
            if(active){
              if(kind==='temperature'&&result.kind==='benchmark'){
                try{localStorage.setItem(pointHistoryKey,JSON.stringify([...new Set([result.id,...pointReportIds()])].slice(0,200)))}catch{/* The report remains accessible in Reports. */}
              }
              setReport(result)
              setSamples((result.rows??[]).slice(-120).map((row,i,all)=>({row,trial:result.total-all.length+i+1})))
              setReportVersion(v=>v+1)
            }
          }
          services.current.refresh()
        }
      }catch(e){if(active){setError(errorMessage(e));sessionStorage.removeItem('job-'+kind);setJobId('');services.current.signal('error')}}
    }
    void poll()
    return()=>{active=false;clearTimeout(timer)}
  },[jobId,kind])

  async function run(){
    if(locked||busy||chosen.length<(kind==='comparison'?2:1))return
    setError('');setSubmitting(true);setJob(undefined);setSamples([])
    try {
      const payload={kind:kind==='temperature'&&single?'benchmark':kind,models:chosen,count,repetitions:reps,warmups,temperature,max_tokens:maxTokens,context_window:ctx,start_mode:start,custom_prompts:kind==='benchmark'||single?custom.split('\n').map(v=>v.trim()).filter(Boolean):[],schema_name:schema||null}
      const response=await post<{id:string}>('/jobs',payload)
      sessionStorage.setItem('job-'+kind,response.id)
      if(mounted.current){services.current.signal('benchmarking',{progress:null,model:chosen[0]});setJobId(response.id);refresh()}
    }catch(e){if(mounted.current){setError(errorMessage(e));services.current.signal('error')}}
    finally{if(mounted.current)setSubmitting(false)}
  }
  function choose(name:string){
    const next=chosen.includes(name)?chosen.filter(m=>m!==name):[...chosen,name]
    setSelected(next)
    if(next.length)aura.selectModel(next.at(-1)!)
  }
  const labReports=useMemo(()=>{const points=pointReportIds();return archive.filter(r=>belongsToLab(r,kind,points))},[archive,kind])
  return <div className={'research-workspace research-'+kind} data-phase={job?.status??'idle'} style={{'--trial-progress':((job?.total?job.completed/job.total:0)*100)+'%'} as CSSProperties}>
    <section className="lab-console">
      <div className="lab-console-head">
        <div className="lab-console-heading"><span className="lab-kicker"><i/>{label[kind]}</span><h2>Experiment configuration</h2><p>{brief[kind]}</p></div>
        <Instrument kind={kind} candidates={candidates} report={report?.kind===kind?report:undefined} chosen={chosen} point={temperature} single={single} job={job}/>
      </div>
      <form onSubmit={e=>{e.preventDefault();void run()}}><fieldset disabled={locked}>
        <div className="lab-label-row"><h3>{kind==='comparison'?'Arena roster':'Execution models'}</h3><span>{chosen.length} selected</span></div>
        <div className={kind==='comparison'?'arena-roster':'lab-chipset'}>
          {candidates.map(m=><label key={m.name} className={'lab-model'+(chosen.includes(m.name)?' chosen':'')}>
            <input type="checkbox" checked={chosen.includes(m.name)} onChange={()=>choose(m.name)}/>
            {kind==='comparison'&&<span className="arena-emblem"><ModelGlyph name={m.name}/></span>}
            <span className="lab-model-name">{m.name}</span><span className="lab-model-check">{chosen.includes(m.name)?<Check size={12}/>:null}</span>
            {kind==='comparison'&&<><small>{m.parameters||'—'} · {m.quantization||'—'}</small><span className="arena-spec"><span>Disk <b>{m.size_bytes==null?'—':num(m.size_bytes/1e9)+' GB'}</b></span><span>Latest rate <b>{num(lastSpeed(archive,m.name))} tok/s</b></span></span><span className="arena-available"><i/>Installed</span></>}
          </label>)}
        </div>
        {!candidates.length&&<Empty>No installed conversational models.</Empty>}
        {kind==='temperature'&&<div className="lab-sweep-controls"><Field label="Temperature protocol"><select value={single?'point':'sweep'} onChange={e=>setSingle(e.target.value==='point')}><option value="sweep">Five-temperature sweep</option><option value="point">Single-temperature benchmark</option></select></Field>{single&&<Field label={'Sampling temperature · '+temperature.toFixed(1)}><input type="range" min="0" max="1" step=".1" value={temperature} onChange={e=>setTemperature(+e.target.value)}/></Field>}</div>}
        <div className="lab-parameters"><Field label="Prompt preset"><select value={count} onChange={e=>setCount(+e.target.value)}>{[5,10,30,50].map(v=><option value={v} key={v}>Up to {v} prompts</option>)}</select></Field>
        <Field label="Repetitions"><input type="number" min={atLeastTwo(kind)?2:1} max="20" required value={reps} onChange={e=>setReps(+e.target.value)}/></Field>
        <Field label="Start condition"><select value={start} onChange={e=>setStart(e.target.value)}><option value="warm">Warm start</option><option value="cold">Cold start</option></select></Field>
        <Field label="Output token limit"><input type="number" min="1" max={Math.min(2048,ctx-1)} required value={maxTokens} onChange={e=>setMaxTokens(+e.target.value)}/></Field></div>
        <details className="lab-advanced"><summary><SlidersHorizontal size={15}/>Advanced settings<ChevronDown size={13}/></summary><div className="lab-parameters">
          <Field label="Warm-up runs"><input type="number" min="0" max="5" value={warmups} onChange={e=>setWarmups(+e.target.value)}/></Field>
          <Field label="Context window"><input type="number" min="512" max="16384" value={ctx} onChange={e=>setCtx(+e.target.value)}/></Field>
          {kind!=='temperature'&&<Field label="Temperature"><input type="number" min="0" max="2" step=".1" value={temperature} onChange={e=>setTemperature(+e.target.value)}/></Field>}
          {kind==='reliability'&&<Field label="Schema"><select value={schema} onChange={e=>setSchema(e.target.value)}><option value="">All schemas</option>{['WeatherInfo','MovieReview','CodeAnalysis','TaskExtraction','SentimentResult'].map(n=><option key={n}>{n}</option>)}</select></Field>}
        </div>{(kind==='benchmark'||single)&&<Field label="Custom dataset · one prompt per line"><textarea value={custom} onChange={e=>setCustom(e.target.value)} placeholder="Leave empty to use the preset"/></Field>}</details>
        <div className="lab-launch"><p><i className={busy?'engaged':''}/>{busy&&!working?'Inference engine busy':working?'Experiment in progress':'Sequential local execution'}</p><button className="primary" disabled={locked||busy||chosen.length<(kind==='comparison'?2:1)}><Play size={14}/>{locked?'Experiment running':kind==='quantization'?'Check variants and run':'Run experiment'}</button></div>
      </fieldset></form>
    </section>
    <ErrorBox message={error}/>
    {job&&<div className="lab-active-grid"><LiveJob job={job} history={history} samples={samples} openReport={openReport}/>{job.status==='running'&&<div className="lab-core-wrap"><Suspense fallback={null}><Core compact/></Suspense></div>}</div>}
    {kind==='reliability'&&labReports.length>0&&<ModelHistory reports={labReports} metric="schema_compliance" label="Schema compliance (fraction)"/>}
    {report?<ReportView key={report.id} report={report}/>:<section className="lab-panel"><header><h2>Latest results</h2></header><Empty>Run an experiment to record measurements.</Empty></section>}
    {labReports.length>0&&<section className="lab-panel lab-ledger"><header><h2>Experiment history</h2><span className="lab-index">{labReports.length} runs</span></header>{labReports.slice(0,8).map(r=><button key={r.id} onClick={()=>openReport(r.id)}><ArrowDownRight size={16}/><span>{when(r.created_at)}<small>{r.models.join(' · ')}</small></span><b>{r.total} trials</b><ArrowUpRight size={15}/></button>)}</section>}
  </div>
}
