import {useEffect,useRef,useState} from 'react'

const nsdc='NSDC · Skill India Digital Hub'
const certificates=[
  ['applied-ai','Foundational Course on Applied Machine Learning and AI','Confederation of Indian Industry (CII)','9 Oct 2026'],
  ['python','Python for Data Science','NPTEL · IIT Madras','Course · Jul–Aug 2026'],
  ['internship','Certificate of Internship','DFA Robotix','Internship · 21 May–30 Jun 2026'],
  ['arc','Welding Assistant (ARC)',nsdc,'15 Apr 2026'],
  ['tig','Welding Assistant (TIG)',nsdc,'13 Apr 2026'],
  ['technician','Welding Technician',nsdc,'13 Apr 2026'],
  ['startup','Design Thinking and Global Startup','KAIST · Coursera','9 Aug 2025'],
  ['fundamentals','Design Thinking: the fundamentals','Infosys Springboard','8 Aug 2025'],
  ['design-thinking','Design Thinking','Infosys Springboard','29 Jul 2025']
]

export default function Certificates(){
  const dialog=useRef(null)
  const [current,setCurrent]=useState(null)

  return <section className="wrap block" id="certificates">
    <div className="heading"><div className="label">Training</div><h2>Certificates</h2></div>
    <div className="credentials">{certificates.map(item=>{
      const [id,title,issuer,date]=item
      return <article key={id}>
        <svg aria-hidden="true" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round">
          <path d="M11 17H3V4h18v7M6 8h11M6 12h4M14 16v6l3-2 3 2v-6"/><circle cx="17" cy="14" r="4"/>
        </svg>
        <div><h3>{title}</h3><p>{issuer}</p><p>{date}</p></div>
        <button aria-haspopup="dialog" onClick={()=>{setCurrent(item);dialog.current.showModal()}}>View Certificate <span aria-hidden="true">↗</span></button>
      </article>
    })}</div>
    <dialog ref={dialog} className="certificate" aria-labelledby="document-title" onClose={()=>setCurrent(null)}>
      {current&&<CertificateViewer item={current} close={()=>dialog.current.close()}/>}
    </dialog>
  </section>
}

function CertificateViewer({item,close}){
  const viewer=useRef(null)
  const [zoom,setZoom]=useState(100)
  const [expanded,setExpanded]=useState(false)
  const [ratio,setRatio]=useState(1.414)
  const [failed,setFailed]=useState(false)
  const path='/certificates/'+item[0]

  useEffect(()=>{
    const sync=()=>setExpanded(document.fullscreenElement===viewer.current)
    document.addEventListener('fullscreenchange',sync)
    return ()=>document.removeEventListener('fullscreenchange',sync)
  },[])

  async function toggleFullscreen(){
    if(document.fullscreenElement===viewer.current){
      await document.exitFullscreen()
    }else if(expanded){
      setExpanded(false)
    }else{
      setExpanded(true)
      // Keep the viewport-sized layout when native fullscreen is unavailable.
      if(document.fullscreenEnabled) await viewer.current.requestFullscreen().catch(()=>{})
    }
  }

  return <div ref={viewer} className={'certificate-viewer'+(expanded?' expanded':'')}>
    <button className="dismiss" aria-label="Close certificate" onClick={close}>&times;</button>
    <h3 id="document-title">{item[1]}</h3>
    <div className="certificate-tools">
      <button aria-label="Zoom out" disabled={zoom<=50} onClick={()=>setZoom(zoom-25)}>&minus;</button>
      <button aria-label="Reset zoom" onClick={()=>setZoom(100)}>{zoom}%</button>
      <button aria-label="Zoom in" disabled={zoom>=400} onClick={()=>setZoom(zoom+25)}>+</button>
      <button onClick={toggleFullscreen}>{expanded?'Exit fullscreen':'Fullscreen'}</button>
      <a href={path+'.pdf'} download>Download PDF</a>
      <a href={path+'.pdf'} target="_blank" rel="noopener noreferrer">Open in new tab &#8599;</a>
    </div>
    <div className="page-scroll" tabIndex={0}>
      {failed?<p role="alert">Preview unavailable. Open or download the PDF above.</p>:
        <img src={path+'.jpg'} alt={item.slice(1).join(', ')} onError={()=>setFailed(true)}
          onLoad={({target})=>setRatio(target.naturalWidth/target.naturalHeight)}
          style={{width:`min(${zoom}cqw, ${zoom*ratio}cqh)`}}/>}
    </div>
  </div>
}
