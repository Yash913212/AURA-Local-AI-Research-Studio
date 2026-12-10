import {useState} from 'react'
import {Activity, Aperture, Check, Cpu, Gauge, Layers3, Monitor, Save, SlidersHorizontal, Sparkles} from 'lucide-react'
import type {Settings as Preferences,Model} from './types'
import {api,errorMessage} from './api'
import {ErrorBox,Field,Loading} from './ui'
import {useAura} from './aura'
import './workspaces-aura.css'
type Props={settings?:Preferences;error:string;save:(p:Preferences)=>void;notify:(s:string)=>void;models:Model[]}
const visualModes=[
  {id:'cinematic',name:'Cinematic',icon:Sparkles,detail:'Full scene detail and richer ambient motion.'},
  {id:'balanced',name:'Balanced',icon:Aperture,detail:'Adaptive detail for everyday local inference.'},
  {id:'performance',name:'Performance',icon:Gauge,detail:'Minimal decorative motion and GPU work.'},
] as const
export default function Settings(props:Props){return props.settings?<Form {...props} initial={props.settings}/>:props.error?<ErrorBox message={props.error}/>:<Loading/>}
function Form({initial,save,notify,models,error:loadError}:Props & {initial:Preferences}){
  const [value,setValue]=useState(initial),[error,setError]=useState(''),[busy,setBusy]=useState(false)
  const {mode,setMode}=useAura()
  function field<K extends keyof Preferences>(key:K,v:Preferences[K]){setValue(s=>({...s,[key]:v}))}
  async function submit(){setBusy(true);setError('');try{const result=await api<Preferences>('/settings',{method:'PATCH',body:JSON.stringify(value)});setValue(result);save(result);notify('Workspace settings saved')}catch(e){setError(errorMessage(e))}finally{setBusy(false)}}
  return <form className="aw-settings" onSubmit={e=>{e.preventDefault();submit()}}><ErrorBox message={error||loadError}/>
    <section className="aw-pane aw-mode-section"><header className="aw-pane-head"><h2><Monitor size={16}/>Visual quality</h2></header>
      <div className="aw-mode-grid" role="radiogroup" aria-label="Visual quality">{visualModes.map(m=><label className={'aw-mode '+m.id+(mode===m.id?' selected':'')} key={m.id}>
        <input type="radio" name="visual-mode" checked={mode===m.id} value={m.id} onChange={()=>setMode(m.id)}/><span className="aw-mode-preview" aria-hidden="true"><i/><i/><i/><m.icon size={24}/></span>
        <span className="aw-mode-name">{m.name}{mode===m.id&&<Check size={14}/>}</span><small>{m.detail}</small>
      </label>)}</div>
      <label className="aw-reduce"><input type="checkbox" checked={value.low_effects} onChange={e=>field('low_effects',e.target.checked)}/><span>Low-effects mode<small>Pause continuous decorative animation in every visual mode.</small></span></label>
    </section>
    <div className="aw-settings-grid"><section className="aw-pane"><header className="aw-pane-head"><h2><SlidersHorizontal size={16}/>Inference defaults</h2></header><div className="aw-settings-body"><div className="form-grid">
      <Field label="Temperature"><input type="number" required min="0" max="2" step=".1" value={value.temperature} onChange={e=>field('temperature',+e.target.value)}/></Field>
      <Field label="Context window (tokens)"><input required type="number" min="512" max="32768" value={value.num_ctx} onChange={e=>field('num_ctx',+e.target.value)}/></Field>
      <Field label="Output limit (tokens)"><input required type="number" min="1" max={Math.min(value.num_ctx-1,4096)} value={value.num_predict} onChange={e=>field('num_predict',+e.target.value)}/></Field>
      <Field label="Conversation history (turns)"><input required type="number" min="0" max="100" value={value.history_turns} onChange={e=>field('history_turns',+e.target.value)}/></Field>
      <Field label="GPU layers · blank for automatic"><input type="number" min="0" max="256" placeholder="Automatic" value={value.num_gpu??''} onChange={e=>field('num_gpu',e.target.value===''?null:+e.target.value)}/></Field>
      </div><Field label="System prompt"><textarea rows={3} value={value.system_prompt} maxLength={8000} onChange={e=>field('system_prompt',e.target.value)}/></Field></div>
    </section><div className="aw-settings-side"><section className="aw-pane"><header className="aw-pane-head"><h2><Activity size={16}/>Diagnostics</h2></header><div className="aw-settings-body"><Field label="Log level"><select value={value.log_level} onChange={e=>field('log_level',e.target.value)}>{['DEBUG','INFO','WARNING','ERROR'].map(l=><option key={l}>{l}</option>)}</select></Field></div></section>
    <section className="aw-pane"><header className="aw-pane-head"><h2><Layers3 size={16}/>Installed models</h2><span className="aw-count">{models.length}</span></header><div className="aw-models">{models.map(m=><div key={m.name}><Cpu size={13}/><code>{m.name}</code></div>)}{!models.length&&<p>No models discovered.</p>}</div></section></div></div>
    <button className="primary" disabled={busy}><Save size={15}/>{busy?'Saving…':'Save settings'}</button>
  </form>
}
