import {useEffect,useState} from 'react'
import type {RefObject} from 'react'
import type {UniverseState} from './ExperienceCanvas'
import {rooms,roomImage} from '../rooms'

export function UniverseFallback({state}:{state:RefObject<UniverseState>}){
  const [chapter,setChapter]=useState(Math.round(state.current.progress))
  useEffect(()=>{
    const timer=window.setInterval(()=>{
      if(!document.hidden&&state.current.active)setChapter(Math.round(state.current.progress))
    },160)
    return ()=>clearInterval(timer)
  },[state])
  return <div className="world-fallback" style={{backgroundImage:'url("'+roomImage(rooms[chapter].id)+'")',backgroundSize:'cover',backgroundPosition:'65% center'}} role="img" aria-label={rooms[chapter].name+' architectural interior'}/>
}
