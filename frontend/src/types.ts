export type Page = 'Overview' | 'AI Playground' | 'Benchmark Lab' | 'Model Arena' | 'Temperature Lab' | 'Reliability Center' | 'Quantization Studio' | 'Document Intelligence' | 'Reports' | 'Settings'
export const labs = { 'Benchmark Lab':'benchmark','Model Arena':'comparison','Temperature Lab':'temperature','Reliability Center':'reliability','Quantization Studio':'quantization' } as const
export type LabPage = keyof typeof labs
export type LabKind = typeof labs[LabPage]
export type Model = {name:string; kind:'chat'|'embedding'|'unknown'; parameters:string|null; quantization:string|null; size_bytes:number|null; digest:string; running:boolean|null}
export type Metrics = {cpu_percent:number|null; ram_percent:number|null; gpu_used_mb:number|null; gpu_total_mb:number|null}
export type Generation = {time_to_first?:number|null; total_duration?:number|null; tokens_generated?:number|null; tokens_per_sec?:number|null; prompt_tokens?:number|null}
export type Message = {role:'user'|'assistant';content:string;metrics?:Generation|null}
export type Conversation = {id:string; title:string; messages?:Message[]; updated_at?:string}
export type Summary = {model:string; trials:number; success_rate:number; latency_mean:number|null; tokens_per_second_mean:number|null; ttft_mean:number|null; schema_compliance:number|null; accuracy:number|null; exact_match_consistency:number|null; [key:string]:unknown}
export type Trial = {model:string;prompt:string;category:string;temperature:number;response:string;success:boolean;latency:number|null;ttft:number|null;tokens_per_second:number|null;output_tokens:number|null;schema_valid:boolean|null;error:string|null;system_cpu_mean_pct?:number|null;system_ram_peak_mib?:number|null;ollama_ram_peak_mib?:number|null;gpu_peak_mib?:number|null;[key:string]:unknown}
export type TemperatureGroup = {model:string; prompt:string;temperature:number;distinct_outputs:number;successful_repeats:number;pairwise_agreement:number|null;latency_mean:number|null;output_tokens_mean:number|null;schema_compliance:number|null}
export type Report = {id:string;kind:LabKind;created_at:string;status:'pending'|'complete';models:string[];total:number;summary:Summary[];rows?:Trial[];note?:string;groups?:TemperatureGroup[]}
export type Overview = {connected:boolean;error?:string|null;models:Model[];hardware:{cpu:string|null;ram_total_gb:number|null;gpu:string|null};metrics:Metrics;conversations:Conversation[];reports:Report[];busy:boolean}
export type Job = {id:string;status:'running'|'completed'|'failed';completed:number;total:number;message?:string;report_id?:string;error?:string;latest?:Trial}
export type Settings = {temperature:number;num_ctx:number;num_predict:number;history_turns:number;system_prompt:string;num_gpu:number|null;low_effects:boolean;log_level:string}
export type DocumentEntry = {id:string;name:string;chunks:number}
export type Source = {id:string;name:string;page?:number;chunk:number;text:string}
export type WorkspaceActions = {go:(page:Page)=>void; notify:(message:string)=>void;refresh:()=>void}

