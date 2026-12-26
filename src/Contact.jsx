import {useEffect,useRef,useState} from 'react'

function Arm(){
  const canvas=useRef(null)
  const controller=useRef(null)
  const [status,setStatus]=useState('waiting')
  const [paused,setPaused]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(()=>{
    let active=true
    const el=canvas.current
    const media=matchMedia('(prefers-reduced-motion: reduce)')
    const preference=()=>setPaused(media.matches)
    media.addEventListener('change',preference)
    const observer=new IntersectionObserver(async ([entry])=>{
      if(!entry.isIntersecting)return
      observer.disconnect()
      try{
        if(!el.getContext('webgl2',{alpha:true,antialias:true}))throw Error()
        const {mountArm}=await import('./robot')
        if(!active)return
        controller.current=mountArm(el)
        setStatus('ready')
      }catch{if(active)setStatus('fallback')}
    },{rootMargin:'250px'})
    observer.observe(el)
    return ()=>{
      active=false
      media.removeEventListener('change',preference)
      observer.disconnect()
      controller.current?.dispose()
      controller.current=null
    }
  },[])
  useEffect(()=>controller.current?.pause(paused),[paused,status])
  return <div className="arm-stage">
    <div className="arm-tag">06 AXES &nbsp; / &nbsp; INDUSTRIAL ROBOT</div>
    <canvas ref={canvas} hidden={status==='fallback'} aria-label="Six-axis industrial arm. Drag to orbit and scroll to zoom."/>
    {status==='fallback'?<div className="no-gl"><strong>Six-axis motion</strong><p>Base rotation, shoulder and elbow position the tool. Three wrist axes control its orientation.</p><small>Enable WebGL 2 for the interactive model.</small></div>:
      status==='ready'&&<div className="arm-controls"><span>Drag to orbit · Scroll to zoom</span>
        <button onClick={()=>setPaused(!paused)}>{paused?'Play':'Pause'}</button>
        <button onClick={()=>controller.current.reset()}>Reset</button></div>}
  </div>
}

export default function Contact({email}){
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState(null)
  const submitting=useRef(false)
  async function submit(event){
    event.preventDefault()
    if(submitting.current)return
    const form=event.currentTarget
    const data=Object.fromEntries(new FormData(form))
    if(!data.name.trim()||!data.message.trim())return setNotice({error:'Enter your name and message.'})
    submitting.current=true
    setBusy(true)
    setNotice(null)
    try{
      const response=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(50000)})
      const result=await response.json().catch(()=>({}))
      if(response.status!==202||!result.submission){
        setNotice({error:result.error||'Could not start sending. Please try again later.'})
        return
      }
      const provider=await fetch('https://api.emailjs.com/api/v1.0/email/send',{
        method:'POST',headers:{'Content-Type':'application/json'},credentials:'omit',
        body:JSON.stringify(result.submission),signal:AbortSignal.timeout(50000)
      })
      if(provider.status!==200||(await provider.text()).trim()!=='OK'){
        setNotice({error:'EmailJS did not confirm sending. Your message is still here.'})
        return
      }
      form.reset()
      setNotice({sent:true})
    }catch(error){
      setNotice({error:error.name==='TimeoutError'?'The request timed out. Sending was not confirmed.':'Could not reach the message service. Please check your connection.'})
    }finally{submitting.current=false;setBusy(false)}
  }
  return <div className="contact-grid">
    <div>
      <div className="heading"><div className="label">Get in touch</div><h2>Contact</h2></div>
      <p>I’m looking for a CAD design internship where I can help turn 3D models into manufacturable robotic parts and assemblies.</p>
      <a className="email" href={'mailto:'+email}>{email}</a>
      <small>Rajkot, Gujarat</small>
      <form onSubmit={submit} className="fields" aria-busy={busy}>
        <label>Your Name<input name="name" placeholder="Full name" required maxLength={80} autoComplete="name"/></label>
        <label>Your Email<input name="email" placeholder="name@example.com" type="email" required maxLength={254} autoComplete="email"/></label>
        <label>Your Message<textarea name="message" placeholder="How can I help?" required maxLength={3000} rows={4}/></label>
        <button className="button primary" disabled={busy}>{busy?'Sending…':'Send Message'}</button>
        {notice?.error&&<div role="alert">{notice.error}</div>}
        {notice?.sent&&<div role="status">Thank you. Your message was accepted for delivery.</div>}
      </form>
    </div>
    <Arm/>
  </div>
}
