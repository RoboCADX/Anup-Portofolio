import {lazy, Suspense, useEffect, useRef, useState} from 'react'
import './cad.css'
const StepViewer=lazy(()=>import('./StepViewer'))

const prettySize = n => n >= 1048576 ? (n/1048576).toFixed(2)+' MB' : Math.ceil(n/1024)+' KB'

function ActionIcon({name}){
  const paths={
    download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
    upload:'M12 15V3m-5 5 5-5 5 5M4 15v5h16v-5',
    view:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z'
  }
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={paths[name]}/>
  </svg>
}

function Preview({model}) {
  return <div className="cad-image">
    {model.hasPreview?<img src={'/api/cad?action=preview&id='+model.id} alt={model.title+' preview'} loading="lazy"/>:
      <div className="cad-placeholder"><svg width="70" height="70" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M24 3 5 13v22l19 10 19-10V13L24 3ZM5 13l19 11 19-11M24 24v21M14 8l19 11v11"/></svg>{model.format}</div>}
  </div>
}

function Download({model}) {
  if(!model.download)return null
  return <a href={'/api/cad?action=download&id='+model.id} download={model.name}
    className="cad-download" aria-label={'Download '+model.name} title={model.name+' · '+prettySize(model.size)}><ActionIcon name="download"/>Download</a>
}

export default function CadGallery(){
  const [models,setModels]=useState([])
  const [mode,setMode]=useState('loading')
  const [interactive,setInteractive]=useState(false)
  const [current,setCurrent]=useState(null)
  const detail=useRef(null)

  async function load(){
    setMode('loading')
    try {
      const response=await fetch('/api/cad',{cache:'no-store'})
      if(!response.ok) throw Error()
      setModels(await response.json())
      setMode('public')
    } catch {setMode('failed')}
  }
  useEffect(()=>{load()},[])
  useEffect(()=>{
    // Dynamic cards can shift the initial target below the fold.
    if(mode==='loading'||!['#contact','#certificates'].includes(location.hash))return
    document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'})
  },[mode])
  useEffect(()=>{if(current) detail.current.showModal()},[current])

  return <section id="cad" className="wrap block">
    <div className="cad-head">
      <div className="heading"><div className="label">Design library</div><h2>CAD Models</h2></div>
      <a className="cad-owner" href="/admin"><ActionIcon name="upload"/>Owner Upload</a>
    </div>
    {mode==='failed'&&<p role="alert">Unable to load the gallery. <button onClick={load}>Try again</button></p>}
    {mode==='loading'&&<p>Loading models…</p>}

    <div className="cad-grid">
      {models.map(m=><article className="cad-tile" key={m.id}>
        <Preview model={m}/>
        <div className="cad-caption">
          <h3>{m.title}</h3>
          <span>{m.software} · {m.format}</span>
          <p>{m.description}</p>
        </div>
        <div className="cad-actions">
          <button className="cad-show" onClick={()=>{setInteractive(m.interactive);setCurrent(m)}}
            aria-label={'View '+m.title} aria-haspopup="dialog">
            <ActionIcon name="view"/>{m.interactive?'View 3D':'View'}
          </button>
          <Download model={m}/>
        </div>
      </article>)}
    </div>
    <p className="note">Drag to rotate a 3D model. Scroll or pinch to zoom.</p>
    <dialog ref={detail} className="cad-detail" aria-labelledby="cad-title" onClose={()=>{setCurrent(null);setInteractive(false)}} onClick={e=>{if(e.target===detail.current) detail.current.close()}}>
      {current&&<article>
        <button className="dismiss" aria-label="Close model" onClick={()=>detail.current.close()}>×</button>
        {interactive?<Suspense fallback={<div className="cad-image">Loading viewer...</div>}>
          <StepViewer model={current} onClose={()=>setInteractive(false)}/>
        </Suspense>:<div className="cad-cover">
          <Preview model={current}/>
          {current.interactive&&<button className="show-3d" onClick={()=>setInteractive(true)}>View in 3D</button>}
        </div>}
        <div className="desc">
          <div className="label">{current.software} · {current.format}</div>
          <h2 id="cad-title">{current.title}</h2><p>{current.description}</p>
          <div className="cad-file"><p>{current.name} · {prettySize(current.size)}</p><Download model={current}/></div>
        </div>
      </article>}
    </dialog>
  </section>
}
