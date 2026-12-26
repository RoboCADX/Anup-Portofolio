import {useEffect,useState} from 'react'

const formats=['step','stp','stl','obj','glb','gltf','sldprt','sldasm','slddrw','igs','iges','dxf']
async function request(route,body){
  const headers={}
  if(typeof body==='string')headers['Content-Type']='application/json'
  const res=await fetch(route,{headers,body,credentials:'same-origin',method:body?'POST':'GET',cache:'no-store'})
  if(res.status===413)throw Error('Upload too large. Reduce the combined size of the model and previews.')
  const result=await res.json()
  if(!res.ok)throw Object.assign(Error(result.error||'Request failed.'),{status:res.status})
  return result
}
async function thumbnail(data,key){
  const file=data.get(key)
  if(!file?.size)return
  if(file.size>10000000)throw Error('Choose an image under 10 MB.')
  const image=await createImageBitmap(file)
  const canvas=document.createElement('canvas')
  const scale=Math.min(1,1300/Math.max(image.width,image.height))
  canvas.width=Math.max(1,Math.round(image.width*scale))
  canvas.height=Math.max(1,Math.round(image.height*scale))
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height)
  image.close()
  const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'))
  if(!png||png.size>2000000)throw Error('Choose a smaller image.')
  data.set(key,png,'thumbnail.png')
}

const api='/api/cad?action='
export default function Admin(){
  const [session,setSession]=useState(null)
  const [items,setItems]=useState([])
  const [selected,select]=useState(null)
  const [error,setError]=useState('')
  const [status,setStatus]=useState('')
  const [busy,setBusy]=useState(true)
  useEffect(()=>{
    let active=true
    async function restore(){
      try{
        const owner=await request(api+'session')
        if(!owner)return
        const models=await request(api+'manage')
        if(active){setSession(owner);setItems(models)}
      }catch(e){if(active&&e.status!==401)setError(e.message)}
      finally{if(active)setBusy(false)}
    }
    restore()
    return ()=>{active=false}
  },[])
  useEffect(()=>{
    if(!session)return
    const timer=setTimeout(()=>{lock();setError('Session ended. Please sign in again.')},Math.max(0,session.expires-Date.now()))
    return ()=>clearTimeout(timer)
  },[session])
  function lock(){
    setSession(null)
    select(null)
    setItems([])
    setStatus('')
  }
  async function run(task){
    setBusy(true)
    setStatus('')
    setError('')
    try{await task()}
    catch(e){
      if(e.status===401||e.status===403)lock()
      setError(e.message)
    }finally{setBusy(false)}
  }
  function signIn(e){
    e.preventDefault()
    const {email,password}=Object.fromEntries(new FormData(e.currentTarget))
    e.currentTarget.reset()
    run(async()=>{
      const owner=await request(api+'login',JSON.stringify({email,password}))
      const models=await request(api+'manage')
      setSession(owner)
      setItems(models)
    })
  }
  function save(e){
    e.preventDefault()
    const data=new FormData(e.currentTarget)
    run(async()=>{
      await thumbnail(data,'thumbnail')
      const saved=await request(api+'save'+(selected.id?'&id='+selected.id:''),data)
      setItems(old=>[saved,...old.filter(m=>m.id!==saved.id)])
      select(null)
      setStatus('Model saved.')
    })
  }
  const pending=items.filter(item=>item.bundled)
  function importModels(models){
    run(async()=>{
      for(const [index,item] of models.entries()){
        setStatus(`Copying and checking ${item.title} (${index+1} of ${models.length})…`)
        const saved=await request(api+'import&id='+item.id,new FormData())
        setItems(old=>old.map(m=>m.id===saved.id?saved:m))
      }
      setStatus((models.length===1?models[0].title:models.length+' models')+' copied and verified in Supabase Storage.')
    })
  }
  function remove(item){
    if(!confirm('Delete '+item.title+' from the gallery?'))return
    run(async()=>{
      await request(api+'delete&id='+item.id,new FormData())
      setItems(old=>old.filter(m=>m.id!==item.id))
      setStatus('Model removed.')
    })
  }
  function portrait(e){
    e.preventDefault()
    const data=new FormData(e.currentTarget)
    run(async()=>{
      await thumbnail(data,'portrait')
      await request('/api/portrait',data)
      setStatus('Local portrait saved.')
    })
  }
  return <main className="wrap dashboard">
    <a href="/#cad">← Portfolio</a>
    <h1>CAD dashboard</h1>
    {error&&<p role="alert">{error}</p>}
    <p role="status">{error?'':status||(busy?'Working…':'')}</p>
    {!session?<form className="fields" onSubmit={signIn}>
      <label>Owner email<input name="email" type="email" autoComplete="username" maxLength={254} required/></label>
      <label>Owner password<input name="password" required type="password" maxLength={256} autoComplete="current-password"/></label>
      <button disabled={busy} className="button primary">Sign in</button>
    </form>:<>
      <div className="admin-row">
        <strong>Supabase · Changes apply to the connected gallery</strong>
        <button disabled={busy} onClick={()=>run(async()=>{try{await request(api+'logout',new FormData())}finally{lock()}})}>Sign out</button>
      </div>
      {selected?<form className="fields" key={selected.id||'new'} onSubmit={save}>
        <h2>{selected.id?'Edit model':'Upload CAD Model'}</h2>
        <label>Model title<input required name="title" maxLength={90} defaultValue={selected.title}/></label>
        <label>Description<textarea required name="description" rows={3} maxLength={350} defaultValue={selected.description}/></label>
        <label>CAD software<input required name="software" list="software" maxLength={60} defaultValue={selected.software}/></label>
        <datalist id="software">{['SolidWorks','PTC Creo','Fusion 360','AutoCAD','FreeCAD','CATIA','NX'].map(s=><option key={s}>{s}</option>)}</datalist>
        {selected.id?<p>{selected.name} · {selected.format}</p>:<>
          <label>File format<select name="format">{formats.map(f=><option key={f} value={f}>{f.toUpperCase()}</option>)}</select></label>
          <label>CAD file<input required name="model" type="file" accept={formats.map(f=>'.'+f).join(',')}/></label>
        </>}
        <label>Upload thumbnail<input name="thumbnail" required={!selected.id} type="file" accept="image/jpeg,image/png,image/webp"/></label>
        <label>Optional 3D preview · self-contained GLB<input name="preview" type="file" accept=".glb"/></label>
        {selected.interactive&&<label className="check"><input type="checkbox" name="removePreview"/>Remove current 3D preview</label>}
        <p>4 MB per model, 4.4 MB total per save. Add a preview in a later edit if needed. Public previews can be copied. Use a simplified mesh.</p>
        <label className="check"><input type="checkbox" name="visible" defaultChecked={selected.visible}/>Show in public gallery</label>
        <label className="check"><input type="checkbox" name="download" defaultChecked={selected.download}/>Allow public download of the original</label>
        <div className="admin-row"><button disabled={busy} className="button primary">Save model</button>
          <button type="button" disabled={busy} onClick={()=>select(null)}>Cancel</button></div>
      </form>:<>
        <button disabled={busy} className="button primary admin-row" onClick={()=>select({})}>Upload CAD Model</button>
        {pending.length>1&&<div className="admin-row">
          <button disabled={busy} onClick={()=>importModels(pending)}>Copy all to Supabase ({pending.length})</button>
        </div>}
        <ul>{items.map(item=><li key={item.id}>
          <div><strong>{item.title}</strong><p>{item.format} · {item.visible?(item.download?'Public with download':'Preview only'):'Private'} · {item.bundled?'Bundled':'Supabase'}</p></div>
          {item.bundled&&<button disabled={busy} onClick={()=>importModels([item])}>Copy to Supabase</button>}
          <button disabled={busy} onClick={()=>select(item)}>Edit</button>
          <button disabled={busy} onClick={()=>remove(item)}>Delete</button>
        </li>)}</ul>
        {session.local&&<form className="fields" onSubmit={portrait}>
          <label>Local profile photo<input required type="file" name="portrait" accept="image/jpeg,image/png,image/webp"/></label>
          <button className="button primary" disabled={busy}>Save photo</button>
        </form>}
      </>}
    </>}
  </main>
}
