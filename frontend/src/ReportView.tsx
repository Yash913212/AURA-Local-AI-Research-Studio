import {useEffect, useMemo, useState} from 'react'
import {BadgeCheck, ChevronDown, Download, FileChartColumn, Layers3} from 'lucide-react'
import {num,pct,when} from './api'
import type {Report,Trial} from './types'
import {Field} from './ui'
import {finite, ResearchPlot} from './ResearchPlots'
import './labs-aura.css'

const metrics:Record<string,string>={
  tokens_per_second_mean:'Generation speed (tok/s)',latency_mean:'Mean latency (s)',ttft_mean:'First visible token (s)',
  latency_p95:'P95 latency (s)',latency_std:'Latency standard deviation (s)',latency_median:'Median latency (s)',
  success_rate:'Delivered responses (fraction)',schema_compliance:'Schema compliance (fraction)',
  accuracy:'Answer-key accuracy (fraction)',exact_match_consistency:'Exact-match consistency (fraction)',
  ollama_ram_peak_mib_mean:'Peak Ollama RSS, mean (MiB)',gpu_peak_mib_mean:'Peak device VRAM, mean (MiB)',
  first_pass_compliance:'First-pass compliance (fraction)',
}

function Validation({rows}:{rows:Trial[]}) {
  const [logOpen,setLogOpen]=useState(false),[logLimit,setLogLimit]=useState(20)
  const evidence=rows.flatMap(r=>Array.isArray(r.evidence)?r.evidence:[]) as {valid?:boolean;error?:string;errors?:string[]}[]
  const invalid=evidence.filter(a=>a.errors?.some(s=>/invalid json/i.test(s))).length
  const schema=evidence.filter(a=>a.valid===false&&a.errors?.length&&!a.errors.some(s=>/invalid json/i.test(s))).length
  const retries=rows.reduce((n,r)=>n+Math.max(0,(Number(r.attempts)||0)-1),0)
  const failed=evidence.filter(a=>!!a.error).length
  const entries=[['Delivered',rows.filter(r=>r.success).length],['Invalid JSON',invalid],['Schema errors',schema],['Corrective requests',retries],['Transport errors',failed]]
  return <section className="lab-panel validation-console"><header><div><span className="lab-kicker">Attempt evidence</span><h2>Validation and correction</h2></div><BadgeCheck size={22}/></header>
    <div className="lab-count-grid">{entries.map(([name,value])=><div key={name}><strong>{value}</strong><span>{name}</span></div>)}</div>
    <details className="validation-log" onToggle={e=>setLogOpen(e.currentTarget.open)}><summary>Validation log <span>{evidence.length} recorded attempts</span><ChevronDown size={14}/></summary>
      {logOpen&&rows.slice(0,logLimit).map((r,i)=><div key={i}><b>{r.model} · {String(r.schema??r.category)}</b><pre>{JSON.stringify(r.evidence??{error:r.error,validation_errors:r.validation_errors},null,2)}</pre></div>)}
    {logOpen&&rows.length>logLimit&&<button className="text-button" onClick={()=>setLogLimit(v=>v+20)}>Show more validation events</button>}</details></section>
}
type Inventory = {tag:string;parameter_count:string;quantization:string;size_gib:number}
function Quantization({report}:{report:Report}) {
  const records=(report as Report & {inventory?:Inventory[]}).inventory??[]
  return <section className="lab-panel quant-weight-panel"><header><div><span className="lab-kicker">Recorded manifest metadata</span><h2>Weight footprint</h2></div><Layers3 size={20}/></header>
    <ResearchPlot label="Installed disk size (GiB)" points={records.map(r=>({x:r.tag,y:finite(r.size_gib)}))} bars color="var(--aura-sage)" small/>
    <div className="lab-metadata-list">{records.map(m=><span key={m.tag}><code>{m.tag}</code><b>{m.quantization}</b><small>{m.parameter_count} · {num(m.size_gib,2)} GiB</small></span>)}</div>
    {report.status==='pending'&&<p className="lab-caption">Performance and accuracy comparisons require matched checkpoint variants.</p>}
  </section>
}

function TrialCard({row,index,opened}:{row:Trial;index:number;opened:boolean}) {
  return <details className="lab-trial" open={opened||undefined}>
    <summary><div><small>{row.category} · Run {Number(row.repetition)||index+1}</small><strong>{row.model}</strong></div>
    <span className={row.success?'lab-success':'lab-failed'}>{row.success?num(row.latency,2)+' s':'Failed'}</span><ChevronDown size={14}/></summary>
    <div className="lab-trial-body"><p>{row.prompt}</p><pre>{row.error||row.response||'Empty output'}</pre>
    {Array.isArray(row.validation_errors)&&row.validation_errors.length>0&&<p>{row.validation_errors.join(' · ')}</p>}
    <div className="lab-evidence-tags"><span>T {num(row.temperature)}</span><span>{num(row.output_tokens,0)} tokens</span><span>{num(row.tokens_per_second)} tok/s</span>
      {row.done_reason==='length'&&<span className="token-limit">Output limit reached</span>}
      {row.schema_valid!=null&&<span>Schema {row.schema_valid?'valid':'invalid'}</span>}
      {typeof row.correct==='boolean'&&<span>Answer key {row.correct?'matched':'missed'}</span>}
      <span>Host RAM {num(row.system_ram_peak_mib,0)} MiB</span><span>Device VRAM {num(row.gpu_peak_mib,0)} MiB</span></div></div>
  </details>
}

export default function ReportView({report}:{report:Report}){
  const [metric,setMetric]=useState('tokens_per_second_mean'),[prompt,setPrompt]=useState(''),[temperatureIndex,setTemperatureIndex]=useState(0)
  const rows=report.rows??[]
  const prompts=useMemo(()=>[...new Set(rows.map(row=>row.prompt))],[rows])
  const comparison=report.kind==='temperature'||report.kind==='comparison'
  const currentPrompt=prompts.includes(prompt)?prompt:prompts[0]
  const groups=(report.groups??[]).filter(g=>g.prompt===currentPrompt)
  const temps=[...new Set(groups.map(g=>g.temperature))].sort((a,b)=>a-b)
  const currentTemp=temps[Math.min(temperatureIndex,Math.max(0,temps.length-1))]
  const visible=comparison?rows.filter(r=>r.prompt===currentPrompt&&(report.kind!=='temperature'||currentTemp===undefined||r.temperature===currentTemp)):rows
  const [rowLimit,setRowLimit]=useState(24)
  useEffect(()=>setRowLimit(24),[currentPrompt,currentTemp,report.id])
  const initial=report.kind[0].toUpperCase()+report.kind.slice(1)
  return <div className="research-results">
    <section className="lab-report-heading report-title"><div><span className="lab-kicker"><FileChartColumn size={14}/>{when(report.created_at)}</span><h2>{initial} results</h2>
      <p>{report.status==='pending'?'Pending matched variants':report.total+' recorded '+(report.total===1?'trial':'trials')} · {report.models.join(', ')}</p></div>
      <div className="download-links">{['json','csv','md'].map(f=><a href={'/api/reports/'+report.id+'/export/'+f} download key={f}><Download size={12}/>{f.toUpperCase()}</a>)}</div></section>
    {report.note&&<p className="lab-report-note">{report.note}</p>}
    {report.kind==='quantization'&&<Quantization report={report}/>}
    {report.summary.length>0&&<section className="lab-panel"><header><div><span className="lab-kicker">Run statistics</span><h2>Model measurements</h2></div>
      <select aria-label="Chart metric" value={metric} onChange={e=>setMetric(e.target.value)}>{Object.entries(metrics).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></header>
      <ResearchPlot label={metrics[metric]} points={report.summary.map(s=>({x:s.model,y:finite(s[metric])}))} bars/>
      <div className="table-scroll"><table><thead><tr>{['Model','Trials','Success','Mean latency','TTFT','Tok/s','Schema','Accuracy','Exact match'].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{report.summary.map(s=><tr key={s.model}><td>{s.model}</td><td>{s.trials}</td><td>{pct(s.success_rate)}</td><td>{num(s.latency_mean,2)} s</td><td>{num(s.ttft_mean,2)} s</td><td>{num(s.tokens_per_second_mean)}</td><td>{pct(s.schema_compliance)}</td><td>{pct(s.accuracy)}</td><td>{pct(s.exact_match_consistency)}</td></tr>)}</tbody></table></div></section>}
    {report.kind==='temperature'&&!!temps.length&&<section className="lab-panel heat-evidence"><header><div><span className="lab-kicker">Repeated observations</span><h2>Variation by temperature</h2></div><span className="lab-heat-number">{currentTemp.toFixed(1)}</span></header>
      <div className="lab-temp-filter"><Field label="Temperature study prompt"><select value={currentPrompt} onChange={e=>setPrompt(e.target.value)}>{prompts.map((p,i)=><option key={p} value={p}>{i+1}. {p}</option>)}</select></Field>
      <Field label="Inspect measured temperature"><input type="range" min="0" max={temps.length-1} value={Math.max(0,temps.indexOf(currentTemp))} aria-valuetext={currentTemp.toFixed(1)} onChange={e=>setTemperatureIndex(+e.target.value)}/></Field></div>
      <div className="table-scroll"><table><thead><tr>{['Model','Temperature','Repeats','Distinct outputs','Exact match','Schema'].map(h=><th key={h}>{h}</th>)}</tr></thead>
      <tbody>{groups.map(g=><tr className={g.temperature===currentTemp?'highlight':''} key={g.model+g.temperature}><td>{g.model}</td><td>{g.temperature.toFixed(1)}</td><td>{g.successful_repeats}</td><td>{g.distinct_outputs}</td><td>{pct(g.pairwise_agreement)}</td><td>{pct(g.schema_compliance)}</td></tr>)}</tbody></table></div></section>}
    {report.kind==='reliability'&&rows.length>0&&<Validation rows={rows}/>}
    {rows.length>0&&<section className="lab-panel"><header><h2>{comparison?'Responses side by side':'Trial details'}</h2><span className="lab-index">{visible.length} observations</span></header>
      {report.kind==='comparison'&&<div className="lab-prompt-picker"><Field label="Compare prompt"><select value={currentPrompt} onChange={e=>setPrompt(e.target.value)}>{prompts.map((p,i)=><option key={p} value={p}>{i+1}. {p}</option>)}</select></Field></div>}
      <div className={comparison?'lab-trial-grid':'lab-trials'}>{visible.slice(0,rowLimit).map((r,i)=><TrialCard key={r.model+'-'+r.prompt+'-'+r.temperature+'-'+r.repetition+'-'+i} row={r} index={i} opened={comparison}/>)}</div>
      {visible.length>rowLimit&&<button className="text-button" onClick={()=>setRowLimit(n=>n+24)}>Show more trials ({Math.min(rowLimit,visible.length)} of {visible.length})</button>}
    </section>}
  </div>
}
