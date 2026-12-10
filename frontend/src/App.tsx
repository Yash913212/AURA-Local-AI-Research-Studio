import {lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState} from 'react'
import {CircleCheck} from 'lucide-react'
import {AuraProvider} from './aura'
import AuroraBackground from './AuroraBackground'
import SpatialNavigation from './SpatialNavigation'
import {takeModelHandoff} from './modelHandoff'
import './aura-shell.css'
import './spatial-navigation.css'
import './architecture.css'
import './theme.css'
import {roomForPage,roomImage} from './rooms'
import type {Page,Overview as OverviewData,Metrics,Settings as Preferences,LabPage} from './types'
import {labs} from './types'
import {api,errorMessage} from './api'
import {ErrorBox,Loading} from './ui'
const Overview=lazy(()=>import('./Overview'))
const Chat=lazy(()=>import('./Chat')), Lab=lazy(()=>import('./Lab')), Reports=lazy(()=>import('./Reports')), Documents=lazy(()=>import('./Documents')), Settings=lazy(()=>import('./Settings'))
const subtitles:Record<Page,string> = {
  'Overview':'A live view of your local inference environment.',
  'AI Playground':'Converse with models running on this machine.',
  'Benchmark Lab':'Measure inference speed, latency and resource use.',
  'Model Arena':'Compare local models on identical, scored tasks.',
  'Temperature Lab':'Measure response variation across sampling temperatures.',
  'Reliability Center':'Validate structured generation against a schema.',
  'Quantization Studio':'Study equivalent local variants at different precisions.',
  'Document Intelligence':'Ask questions grounded in your local documents.',
  'Reports':'Explore and export recorded experiment results.',
  'Settings':'Configure your local inference workspace.',
}
const route = (p:Page)=>p.toLowerCase().replaceAll(' ','-')
function locationPage(){return (Object.keys(subtitles) as Page[]).find(p=>route(p)===window.location.hash.slice(1))??'Overview'}

export default function App(){
  const [destination,setDestination]=useState<{page:Page;model?:string}>(()=>({page:locationPage()}))
  const {page,model}=destination
  const [transition,setTransition]=useState<'exiting'|'entering'|'settled'>('settled')
  const [menu,setMenu]=useState(false)
  const [overview,setOverview]=useState<OverviewData>(),[error,setError]=useState(''),[pending,setPending]=useState(false),[history,setHistory]=useState<Metrics[]>([])
  const [settings,setSettings]=useState<Preferences>(),[settingsError,setSettingsError]=useState(''),[toast,notify]=useState(''),[chatId,setChatId]=useState(''),[reportId,setReportId]=useState('')
  const flight=useRef(false),main=useRef<HTMLElement>(null),hasNavigated=useRef(false)
  const quiet=!!settings?.low_effects
  const refresh=useCallback(async()=>{
    if(flight.current)return
    flight.current=true;setPending(true)
    try {
      const data=await api<OverviewData>('/overview')
      setOverview(data);setHistory(h=>[...h.slice(-29),data.metrics]);setError('')
    } catch(e){setError(errorMessage(e));setOverview(undefined)}
    finally{flight.current=false;setPending(false)}
  },[])
  const getSettings=useCallback(()=>{api<Preferences>('/settings').then(v=>{setSettings(v);setSettingsError('')}).catch(e=>setSettingsError(errorMessage(e)))},[])
  useEffect(()=>{
    refresh();getSettings()
    const timer=setInterval(()=>{if(!document.hidden)refresh()},5000)
    return()=>clearInterval(timer)
  },[refresh,getSettings])

  useEffect(()=>{
    let timer:ReturnType<typeof setTimeout>
    const handle=()=>{
      clearTimeout(timer)
      const target=locationPage(),initialModel=takeModelHandoff(target)
      const reduced=document.documentElement.dataset.motion==='quiet'||matchMedia('(prefers-reduced-motion: reduce)').matches
      setMenu(false)
      const commit=()=>{
        hasNavigated.current=true
        setDestination({page:target,model:initialModel})
        setTransition(reduced?'settled':'entering')
        if(!reduced)timer=setTimeout(()=>setTransition('settled'),230)
      }
      if(reduced)commit()
      else{setTransition('exiting');timer=setTimeout(commit,120)}
    }
    window.addEventListener('hashchange',handle)
    return()=>{clearTimeout(timer);window.removeEventListener('hashchange',handle)}
  },[])
  useLayoutEffect(()=>{
    document.title=page==='Overview'?'AURA — Local AI Research Studio':page+' · AURA — Local AI Research Studio'
    if(!hasNavigated.current)return
    window.scrollTo({top:0,behavior:'instant'})
    main.current?.focus({preventScroll:true})
  },[destination,page])
  useEffect(()=>{if(!toast)return;const timer=setTimeout(()=>notify(''),3600);return()=>clearTimeout(timer)},[toast])
  function go(p:Page){setMenu(false);window.location.hash=route(p)}
  function nav(p:Page){if(p==='Reports')setReportId('');go(p)}
  const actions={go,notify,refresh}
  return <AuraProvider page={page} lowEffects={quiet} busy={!!overview?.busy} offline={!!error||overview?.connected===false}>
    <div className={'shell spatial-shell '+(page==='Overview'?'is-observatory ':'')+(quiet?'low-effects':'')} data-route-state={transition} data-menu-open={menu} data-route={route(page)}>
      {page!=='Overview'&&<AuroraBackground/>}
      <a className="skip-link" href="#workspace" onClick={e=>{e.preventDefault();main.current?.focus()}}>Skip navigation</a>
      <SpatialNavigation page={page} open={menu} setOpen={setMenu} go={nav} connected={overview?.connected} apiError={!!error} pending={pending} refresh={()=>{refresh();getSettings()}}/>
      <div className="workspace" inert={transition==='exiting'}>
        <main id="workspace" ref={main} tabIndex={-1} aria-label={page}>
          {page!=='Overview'&&<div className="page-heading spatial-heading" style={{backgroundImage:`linear-gradient(90deg,#101210 15%,#10121044),url("${roomImage(roomForPage(page).id)}")`}}><div><span className="workspace-eyebrow">{roomForPage(page).name} / AURA workspace</span><h1>{page}</h1><p>{subtitles[page]}</p></div></div>}
          <ErrorBox message={error?'Local API unavailable. '+error:overview?.error}/>
          <Suspense fallback={<Loading/>}>
            {page==='Overview'?<Overview overview={overview} history={history} quiet={quiet} {...actions} openChat={id=>{setChatId(id);go('AI Playground')}} openReport={id=>{setReportId(id);go('Reports')}}/>:
              page==='AI Playground'?<Chat models={overview?.models??[]} initialId={chatId} initialModel={model} setInitialId={setChatId} settings={settings} {...actions}/>:
              page==='Reports'?<Reports initialId={reportId} setId={setReportId}/>:
              page==='Document Intelligence'?<Documents models={overview?.models??[]} notify={notify}/>:
              page==='Settings'?<Settings settings={settings} error={settingsError} save={value=>{setSettings(value);setSettingsError('')}} notify={notify} models={overview?.models??[]}/>:
              <Lab history={history} page={page as LabPage} kind={labs[page as LabPage]} initialModel={model} models={overview?.models??[]} busy={!!overview?.busy} refresh={refresh} openReport={id=>{setReportId(id);go('Reports')}}/>}
          </Suspense>
        </main>
      </div>
      {toast&&<div role="status" className="toast"><CircleCheck size={16}/>{toast}</div>}
    </div>
  </AuraProvider>
}
