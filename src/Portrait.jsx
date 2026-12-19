import { useEffect, useRef, useState } from 'react'

export default function Portrait() {
  const [photo,setPhoto]=useState('/cad/portrait.png')
  const dialog=useRef(null)
  useEffect(()=>{
    const refresh=()=>{
      fetch('/cad/portrait.json',{cache:'no-store'}).then(res=>res.json())
        .then(({version})=>setPhoto(version?'/cad/portrait.png?v='+version:''))
        .catch(()=>setPhoto(''))
    }
    window.addEventListener('portrait-change',refresh)
    return ()=>window.removeEventListener('portrait-change',refresh)
  },[])

  function tilt(e){
    if(e.pointerType==='touch'||matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const el=e.currentTarget
    const rect=el.getBoundingClientRect()
    el.style.setProperty('--rx', (0.5-(e.clientY-rect.top)/rect.height)*12+'deg')
    el.style.setProperty('--ry', ((e.clientX-rect.left)/rect.width-0.5)*12+'deg')
  }

  return <div className="portrait-wrap">
    <button className="portrait" onPointerMove={tilt} onPointerLeave={e=>e.currentTarget.removeAttribute('style')}
      aria-label={photo?'Enlarge photo of Anup Kumar Singh':'About Anup Kumar Singh'} aria-haspopup="dialog"
      onClick={()=>dialog.current.showModal()}>
      <svg className="dial" aria-hidden="true" viewBox="0 0 500 500" fill="none" stroke="currentColor">
        <circle cx="250" cy="250" r="237" opacity=".28"/>
        <circle cx="250" cy="250" r="225" strokeWidth="9" opacity=".5" pathLength="180" strokeDasharray=".15 .85"/>
        <path d="M250 1v24m0 450v24M1 250h24m450 0h24"/>
        <circle cx="250" cy="250" r="237" strokeWidth="4" pathLength="100" strokeDasharray="12 38"/>
        <circle cx="82.4" cy="82.4" r="6" fill="currentColor"/>
        <circle cx="417.6" cy="417.6" r="6" fill="currentColor"/>
      </svg>
      <span className="portrait-disc">
        {photo?<img src={photo} alt="Anup Kumar Singh" onError={()=>setPhoto('')}/>:
          photo==='' && <span className="monogram" aria-hidden="true">AKS</span>}
      </span>
      <span className="portrait-action" aria-hidden="true">
        <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d={photo?'M14 4h6v6m0-6-7 7m-3 9H4v-6m0 6 7-7':'M6 18 18 6M6 6h12v12'}/>
        </svg>
      </span>
    </button>
    <span className="status"><i/>Open to CAD design internships</span>
    <dialog ref={dialog} className="portrait-detail" aria-label="Anup Kumar Singh" onClick={e=>{if(e.target===dialog.current) dialog.current.close()}}>
      <button className="dismiss" aria-label="Close profile" onClick={()=>dialog.current.close()}>×</button>
      {photo?<img src={photo} alt="Anup Kumar Singh"/>:<div className="desc">
        <div className="label">Mechanical engineering</div><h2>Anup Kumar Singh</h2>
        <p>I study robotics at Marwadi University in Rajkot. My design work includes a pantograph mechanism, a belt drive and a bevel gear pair.</p>
        <a className="button primary" href="#cad" onClick={()=>dialog.current.close()}>Browse my CAD models</a>
      </div>}
    </dialog>
  </div>
}
