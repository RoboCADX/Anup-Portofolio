import {useRef,useState} from 'react'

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
  const [zoom,setZoom]=useState(false)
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
    <dialog ref={dialog} className="certificate" aria-labelledby="document-title" onClose={()=>{setCurrent(null);setZoom(false)}}>
      <button className="dismiss" aria-label="Close certificate" onClick={()=>dialog.current.close()}>×</button>
      {current&&<>
        <h3 id="document-title">{current[1]}</h3>
        {navigator.pdfViewerEnabled&&innerWidth>760?
          <iframe title={current[1]} src={'/certificates/'+current[0]+'.pdf#toolbar=0&view=Fit'}/>:
          <div className="page-scroll"><button aria-label="Toggle magnification" aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>
            <img src={'/certificates/'+current[0]+'.jpg'} alt={current.slice(1).join(', ')}/>
          </button></div>}
      </>}
    </dialog>
  </section>
}
