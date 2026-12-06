'use client'

import { useEffect,useRef,useState } from 'react'

export function LessonVideo({ lesson,resume,save,caption,language }: {lesson:string;resume:number;save:boolean;caption?:string;language?:string}) {
  const video = useRef<HTMLVideoElement>(null)
  const sent = useRef(resume)
  const [error,setError] = useState(false)
  useEffect(()=>{
    if (!save) return
    const player = video.current
    if (!player) return
    let chain = Promise.resolve()
    const report = (force:boolean) => {
      const position = Math.floor(player.currentTime)
      if (!player.readyState || position===sent.current || (!force && Math.abs(position-sent.current)<10)) return
      sent.current = position
      chain = chain.then(async ()=>{
        try {
          const response = await fetch('/api/learning/progress',{
            method:'POST',headers:{'Content-Type':'application/json'},keepalive:true,body:JSON.stringify({lesson,position}),
          })
          if (!response.ok) throw new Error('Progress could not be stored')
          setError(false)
        } catch {
          if (sent.current===position) sent.current=-100
          setError(true)
        }
      })
    }
    const interval = () => report(false)
    const flush = () => report(true)
    player.addEventListener('timeupdate',interval)
    player.addEventListener('pause',flush)
    player.addEventListener('ended',flush)
    window.addEventListener('pagehide',flush)
    return ()=>{
      flush()
      player.removeEventListener('timeupdate',interval)
      player.removeEventListener('pause',flush)
      player.removeEventListener('ended',flush)
      window.removeEventListener('pagehide',flush)
    }
  },[lesson,save])
  return <div className="stack"><video ref={video} controls playsInline preload="metadata" src={'/api/media/video/'+lesson}
    onLoadedMetadata={event=>{
      const player = event.currentTarget
      if (resume > 0 && resume < player.duration) player.currentTime=resume
    }}>{caption && <track kind="captions" label="Lesson captions" srcLang={language||'en'} src={'/api/media/caption/'+caption} /> }</video>
    {error&&<p role="alert" className="notice notice-error">Playback position could not be saved. LearnSphere will retry while you watch.</p>}
  </div>
}
