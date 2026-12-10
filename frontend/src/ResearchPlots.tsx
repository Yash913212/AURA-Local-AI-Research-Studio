import {memo, useId, useState} from 'react'
import {Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis} from 'recharts'
import {useAura} from './aura'
import type {Report} from './types'
import {Field} from './ui'
import {num, when} from './api'

export type PlotPoint = {x:string|number; y:number|null}
const ink = 'var(--aura-muted)'
const chartTooltip = {background:'var(--aura-raised)', border:'1px solid var(--aura-line-strong)', color:'var(--aura-ink)', borderRadius:4, fontSize:12}
const tick = {fill:ink, fontSize:10}
export const finite = (value:unknown):number|null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null

export const ResearchPlot = memo(function ResearchPlot({points, label, color='var(--aura-accent)', bars=false, small=false, live=false}: {
  points:PlotPoint[];label:string;color?:string;bars?:boolean;small?:boolean;live?:boolean
}) {
  const id = useId().replace(/:/g,'')
  const {reduced, mode} = useAura()
  if (!points.some(p=>p.y !== null)) return <div className="lab-no-samples">No recorded samples</div>
  const chartProps = {data:points, margin:{top:10,right:12,bottom:0,left:small?-20:0}}
  const animate = !reduced && mode !== 'performance' && !live
  const axes = <>
    <CartesianGrid stroke="var(--aura-line)" strokeDasharray="3 5" vertical={false}/>
    <XAxis dataKey="x" tickLine={false} axisLine={false} tick={tick} interval="preserveStartEnd" minTickGap={20}/>
    <YAxis tickLine={false} axisLine={false} tick={tick} width={48} tickFormatter={n=>num(n)}/>
    <Tooltip contentStyle={chartTooltip} cursor={{stroke:'var(--aura-line-strong)',fill:'var(--aura-accent-soft)'}}/>
  </>
  return <div className={'lab-plot'+(small?' small':'')} role="img" aria-label={label+' chart, '+points.filter(p=>p.y !== null).length+' recorded samples'}>
    <ResponsiveContainer width="100%" height="100%" minWidth={0} debounce={60}>
      {bars ? <BarChart {...chartProps}>{axes}<Bar dataKey="y" name={label} fill={color} radius={[3,3,0,0]} maxBarSize={54} isAnimationActive={animate} animationDuration={420}/></BarChart>
       : <AreaChart {...chartProps}>
         <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity={0.28}/><stop offset="100%" stopColor={color} stopOpacity={0.015}/></linearGradient></defs>
         {axes}<Area dataKey="y" name={label} type="linear" stroke={color} strokeWidth={2} fill={'url(#'+id+')'} dot={{r:2.5,fill:color,strokeWidth:0}} activeDot={{r:4}} isAnimationActive={animate} animationDuration={500}/>
       </AreaChart>}
    </ResponsiveContainer>
  </div>
})

export function ModelHistory({reports, metric='tokens_per_second_mean', label='Generation speed (tok/s)'}:{
  reports:Report[];metric?:string;label?:string
}) {
  const models = [...new Set(reports.flatMap(r=>r.summary.map(s=>s.model)))]
  const [selected,setSelected] = useState('')
  const model = models.includes(selected) ? selected : models[0]
  const points = [...reports].reverse().flatMap(r=>{
    const match = r.summary.find(s=>s.model===model)
    return match ? [{x:when(r.created_at), y:finite(match[metric])}] : []
  })
  return <section className="lab-panel lab-history-plot"><header><div><span className="lab-kicker">{label}</span><h2>Model history</h2></div>
    {models.length>0&&<Field label="History model"><select value={model} onChange={e=>setSelected(e.target.value)}>{models.map(m=><option key={m}>{m}</option>)}</select></Field>}
    </header><ResearchPlot points={points} label={label} color="var(--aura-sage)"/><small>Per-run observations in recorded order. Experiment settings may differ.</small></section>
}
