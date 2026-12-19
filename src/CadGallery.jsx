import {lazy, Suspense, useEffect, useRef, useState} from 'react'
import './cad.css'
const StepViewer=lazy(()=>import('./StepViewer'))

const prettySize = n => n >= 1048576 ? (n/1048576).toFixed(2)+' MB' : Math.ceil(n/1024)+' KB'

function Arrow({up=false}) {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={up?'M12 15V3M6 9l6-6 6 6':'M12 3v12M6 9l6 6 6-6'}/><path d="M4 15v5h16v-5"/>
  </svg>
}

async function makePreview(image) {
  if (!image) return null
  const bitmap=await createImageBitmap(image)
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,1500/Math.max(bitmap.width,bitmap.height))
  canvas.width=Math.max(1,Math.round(bitmap.width*scale))
  canvas.height=Math.max(1,Math.round(bitmap.height*scale))
  canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height)
  bitmap.close()
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Could not read image.')),'image/png'))
}

function Preview({model}) {
  return <div className="cad-image">
    {model.hasPreview?<img src={'/cad/'+model.id+'/preview.png'} alt={model.title+' preview'} loading="lazy"/>:
      <div className="cad-placeholder"><svg width="70" height="70" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M24 3 5 13v22l19 10 19-10V13L24 3ZM5 13l19 11 19-11M24 24v21M14 8l19 11v11"/></svg>STEP AP214</div>}
  </div>
}

function Download({model}) {
  return <a href={'/cad/'+model.id+'/model.'+model.ext} download={model.name}
    className="cad-download" aria-label={'Download '+model.name} title="Download STEP AP214"><Arrow/></a>
}

async function ownerRequest(route,token,body) {
  const response=await fetch('/cad/'+route,{
    method:'POST', headers:{'X-CAD-Upload':'1',...(token?{Authorization:'Bearer '+token}:{})}, body
  })
  const result=await response.json()
  if (!response.ok) throw Object.assign(new Error(result.error||'Request failed.'),{status:response.status})
  return result
}

function OwnerControls({onAdded}) {
  const [owner,setOwner]=useState(null)
  const [portrait,setPortrait]=useState(false)
  const [files,setFiles]=useState([])
  const [errors,setErrors]=useState([])
  const [busy,setBusy]=useState(false)
  const dialog=useRef(null)
  const form=useRef(null)

  function reset(photo=false){
    form.current.reset()
    setPortrait(photo)
    setFiles([])
    setErrors([])
  }
  function lock(){
    ownerRequest('lock',owner.token).catch(()=>{})
    reset()
    setOwner(null)
    dialog.current.close()
  }
  useEffect(()=>{
    if(!owner) return
    const timer=setTimeout(()=>{
      setOwner(null)
      setFiles([])
      setErrors(['Session ended. Enter your password to continue.'])
    },Math.max(0,owner.expires-Date.now()))
    return ()=>clearTimeout(timer)
  },[owner])

  async function unlock(){
    const password=form.current.elements.password.value
    try {
      const session=await ownerRequest('unlock',null,password)
      reset()
      setOwner(session)
    } catch(error) {
      setErrors([error.message])
    }
  }

  async function upload(){
    if(portrait){
      try {
        const image=await makePreview(files[0])
        await ownerRequest('portrait',owner.token,image)
        window.dispatchEvent(new Event('portrait-change'))
        dialog.current.close()
        window.location.hash='home'
      } catch(error) {
        if(error.status===401) setOwner(null)
        setErrors([error.message])
      }
      return
    }
    const single=files.length===1
    const failures=[], added=[]
    for (const file of files){
      try {
        if(!/\.(step|stp)$/i.test(file.name)) throw Error('Choose a .step or .stp file.')
        if(!file.size || file.size>104857600) throw Error('Select a nonempty file up to 100 MB.')
        const data=new FormData()
        data.append('file',file)
        if(single){
          data.append('title',form.current.elements.modelTitle.value.trim())
          const image=await makePreview(form.current.elements.image.files[0])
          if(image) data.append('preview',image,'preview.png')
        }
        added.unshift(await ownerRequest('upload',owner.token,data))
      } catch(error) {
        failures.push(file.name+' — '+error.message)
        if(error.status===401){setOwner(null);break}
      }
    }
    reset()
    setErrors(failures)
    if(added.length) onAdded(added)
    if(!failures.length) dialog.current.close()
  }

  async function submit(e){
    e.preventDefault()
    setBusy(true)
    setErrors([])
    try { if(owner) await upload(); else await unlock() }
    finally { setBusy(false) }
  }

  return <div className="cad-controls">
    {owner&&<button onClick={lock}>Lock uploads</button>}
    <button className={owner?'button primary':'button outline'} onClick={()=>{reset();dialog.current.showModal()}}>
      {owner?<><Arrow up/>Upload models</>:<>Owner access</>}
    </button>
    <dialog className="cad-upload" ref={dialog} aria-labelledby="upload-title" onCancel={e=>{if(busy)e.preventDefault()}} onClose={()=>reset()}>
      <form ref={form} onSubmit={submit}>
        <button className="dismiss" type="button" disabled={busy} aria-label="Close" onClick={()=>dialog.current.close()}>×</button>
        <div className="label">Portfolio</div>
        <h2 id="upload-title">{owner?'Manage portfolio':'Owner access'}</h2>
        <fieldset disabled={busy}>
          {owner&&<div className="owner-tabs">
            <button type="button" aria-pressed={!portrait} onClick={()=>reset(false)}>CAD models</button>
            <button type="button" aria-pressed={portrait} onClick={()=>reset(true)}>Profile photo</button>
          </div>}
          {!owner?<div key="login">
            <p>Enter your password to manage CAD models and your profile photo.</p>
            <label>Owner password<input name="password" type="password" required maxLength="256" autoComplete="current-password" spellCheck="false"/></label>
          </div>:portrait?<div key="photo">
            <p>Choose a clear portrait with your face near the center. Saving replaces your homepage photo.</p>
            <label>Profile photo<input type="file" accept="image/jpeg,image/png,image/webp" required onChange={e=>{setFiles(Array.from(e.target.files));setErrors([])}}/></label>
          </div>:<div key="upload">
            <p>Models are saved in the project. Visitors can view previews and download the original STEP files.</p>
            <label>STEP AP214 files<input type="file" accept=".step,.stp" multiple required onChange={e=>{setFiles(Array.from(e.target.files));setErrors([])}}/></label>
            <p>.step or .stp · 100 MB each</p>
            {files.length===1?<div>
              <label>Model name (optional)<input name="modelTitle" type="text" maxLength="90" placeholder={files[0].name}/></label>
              <label>Preview image (optional)<input type="file" name="image" accept="image/png,image/jpeg,image/webp"/></label>
            </div>:<p>Choose one model at a time to add a title and preview image.</p>}
          </div>}
          {errors.map((err,i)=><p role="alert" key={i}>{err}</p>)}
          <button className="button primary" disabled={!!owner&&!files.length} type="submit">{busy?'Please wait…':owner?(portrait?'Save photo':'Add to gallery'):'Unlock uploads'}</button>
        </fieldset>
      </form>
    </dialog>
  </div>
}

export default function CadGallery(){
  const [models,setModels]=useState([])
  const [mode,setMode]=useState('loading')
  const [interactive,setInteractive]=useState(false)
  const [current,setCurrent]=useState(null)
  const [message,setMessage]=useState('')
  const detail=useRef(null)

  async function load(){
    setMode('loading')
    try {
      const response=await fetch('/cad/index.json',{cache:'no-store'})
      if(!response.ok) throw Error()
      setModels(await response.json())
      setMode(response.headers.get('X-CAD-Upload')==='local'?'local':'public')
    } catch {setMode('failed')}
  }
  useEffect(()=>{load()},[])
  useEffect(()=>{if(current) detail.current.showModal()},[current])

  function added(items){
    setModels(old=>[...items,...old])
    setMessage(items.length+' model'+(items.length===1?'':'s')+' added.')
  }
  return <section id="cad" className="wrap block">
    <div className="cad-head">
      <div className="heading"><div className="label">Design library</div><h2>CAD Models</h2></div>
      {mode==='local'&&<OwnerControls onAdded={added}/>}
    </div>
    {mode==='failed'&&<p role="alert">Unable to load the gallery. <button onClick={load}>Try again</button></p>}
    {mode==='loading'&&<p>Loading models…</p>}
    {message&&<p role="status">{message}</p>}
    <div className="cad-grid">
      {models.map(m=><article className="cad-tile" key={m.id}>
        <button className="cad-show" onClick={()=>setCurrent(m)} aria-label={'View '+m.title} aria-haspopup="dialog">
          <Preview model={m}/>
          <span className="cad-caption"><strong>{m.title}</strong><span>STEP AP214 · {prettySize(m.size)}</span></span>
        </button>
        <Download model={m}/>
      </article>)}
    </div>
    <p className="note">Select a model to rotate it in 3D, or use the download button to save the STEP AP214 file.</p>
    <dialog ref={detail} className="cad-detail" aria-labelledby="cad-title" onClose={()=>{setCurrent(null);setInteractive(false)}} onClick={e=>{if(e.target===detail.current) detail.current.close()}}>
      {current&&<article>
        <button className="dismiss" aria-label="Close model" onClick={()=>detail.current.close()}>×</button>
        {interactive?<Suspense fallback={<div className="cad-image">Loading viewer...</div>}>
          <StepViewer model={current} onClose={()=>setInteractive(false)}/>
        </Suspense>:<div className="cad-cover">
          <Preview model={current}/>
          <button className="show-3d" onClick={()=>setInteractive(true)}>View in 3D</button>
        </div>}
        <div className="desc">
          <div className="label">STEP AP214</div>
          <h2 id="cad-title">{current.title}</h2>
          <div className="cad-file"><p>{current.name} · {prettySize(current.size)}</p><Download model={current}/></div>
        </div>
      </article>}
    </dialog>
  </section>
}
