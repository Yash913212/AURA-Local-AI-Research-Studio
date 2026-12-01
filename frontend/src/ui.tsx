import { useEffect, useState } from 'react'
import { AlertTriangle, Inbox, LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { errorMessage } from './api'

export function Empty({children}:{children:ReactNode}) {return <div className="empty"><Inbox size={20}/><span>{children}</span></div>}
export function ErrorBox({message}:{message?:string|null}) {return message?<div role="alert" className="error"><AlertTriangle size={17}/><span>{message}</span></div>:null}
export function Loading(){return <div className="loading" role="status"><LoaderCircle className="spin" size={18}/> Loading local data…</div>}
export function Field({label,children}:{label:string;children:ReactNode}) {return <label className="field"><span>{label}</span>{children}</label>}
export function Panel({title,action,children}:{title:string;action?:ReactNode;children:ReactNode}) {return <section className="panel"><div className="panel-heading"><h2>{title}</h2>{action}</div>{children}</section>}
export function useLoad<T>(loader:()=>Promise<T>,key:string|number) {
 const [data,setData]=useState<T>()
 const [error,setError]=useState('')
 useEffect(()=>{let active=true;setData(undefined);setError('');loader().then(v=>{if(active)setData(v)}).catch(e=>{if(active)setError(errorMessage(e))});return()=>{active=false}},[key])
 return {data,error}
}

