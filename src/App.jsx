import { useEffect, useRef, useState } from 'react'
import Portrait from './Portrait'
import Appearance from './Appearance'
import CadGallery from './CadGallery'

const links = {
  email: 'anup.singh125278@marwadiuniversity.ac.in',
  github: 'https://github.com/RoboCADX',
  linkedin: 'https://www.linkedin.com/in/anup-kumar-singh-8816a6342/',
  resume: '/Anup_Kumar_Singh_Resume.pdf',
  tutor: 'https://6-axis-robotics-arm-tutor-vxcicxn5u4oakcsxd4u5nf.streamlit.app/'
}
const paths = {
  upRight:'M5 19 19 5M6 5h13v13',
  right:'M3 12h17m-7-7 7 7-7 7',
  down:'M12 3v17m-7-7 7 7 7-7',
  up:'M12 21V4m-7 7 7-7 7 7',
  download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  mail:'M2 5h20v14H2zM2 6l10 8L22 6',
  github:'M9 22v-4c-4 1-4-2-6-3m12 7v-4a4 4 0 0 0-1-3c3.5-.4 7-1.7 7-6a5.6 5.6 0 0 0-1.5-4 5 5 0 0 0-.1-3S18 1.5 15 3a13 13 0 0 0-6 0C6 1.5 4.6 2 4.6 2a5 5 0 0 0-.1 3A5.6 5.6 0 0 0 3 9c0 4.3 3.5 5.6 7 6a4 4 0 0 0-1 3',
  linkedin:'M3 9h3v12H3zM6 4.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M10 9h3v1.7C15 7.5 21 8 21 14v7h-3v-7c0-3-5-3-5 .5V21h-3z',
  menu:'M3 6h18M3 12h18M3 18h18',
  close:'M5 5l14 14M19 5 5 19',
  cube:'M12 2 3 7v10l9 5 9-5V7zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
  tool:'M3 21l6-8a7 7 0 0 1 8-10l-4 4 4 4 4-4a7 7 0 0 1-10 8l-6 6z',
  code:'M6 7l-5 5 5 5M18 7l5 5-5 5M14 4l-4 16',
  chip:'M5 5h14v14H5zM9 9h6v6H9zM9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3M19 9h3m-3 6h3',
}
function Icon({name,size=20}){
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]}/></svg>
}
const sections=['Home','About','Projects','CAD','Skills','Education','Contact']
function Header(){
  const [open,setOpen]=useState(false)
  const [active,setActive]=useState('home')
  useEffect(()=>{
    const items=[...document.querySelectorAll('section[id],footer[id]')]
    const update=()=>{
      if(window.scrollY+window.innerHeight>=document.documentElement.scrollHeight-2){
        setActive('contact')
        return
      }
      const current=items.filter(item=>item.getBoundingClientRect().top<=window.innerHeight*.36).pop()
      setActive(current?.id || 'home')
    }
    update()
    window.addEventListener('scroll',update,{passive:true})
    return ()=>window.removeEventListener('scroll',update)
  },[])
  return <header onKeyDown={e=>{if(e.key==='Escape') setOpen(false)}}>
    <div className="wrap bar" onClick={e=>{if(e.target.closest('a')) setOpen(false)}}>
      <a className="logo" href="#home"><img src="/mark.svg" width="39" height="36" alt=""/>Anup Singh</a>
      <nav id="nav" className={open?'open':''} aria-label="Main">{sections.map(s=>
        <a key={s} href={'#'+s.toLowerCase()} aria-current={active===s.toLowerCase()?'location':undefined}>{s==='CAD'?'CAD Models':s}</a>
      )}</nav>
      <div className="header-tools"><Appearance closeNav={()=>setOpen(false)}/>
      <a className="button contact" href="#contact">Get in touch <Icon name="upRight" size={17}/></a></div>
      <button className="menu" aria-label={open?'Close menu':'Open menu'} aria-expanded={open} aria-controls="nav" onClick={()=>setOpen(!open)}><Icon name={open?'close':'menu'} size={25}/></button>
    </div>
  </header>
}
function Socials(){
  return <div className="social">
    <a aria-label="LinkedIn" href={links.linkedin}><Icon name="linkedin" size={21}/></a>
    <a aria-label="GitHub" href={links.github}><Icon name="github" size={22}/></a>
    <a aria-label="Email Anup" href={'mailto:'+links.email}><Icon name="mail" size={21}/></a>
  </div>
}
function Resume(){
  return <>
    <a className="button outline" href={links.resume} target="_blank" rel="noopener noreferrer">View Resume <Icon name="upRight" size={18}/></a>
    <a className="button outline" href={links.resume} download="Anup_Kumar_Singh_Resume.pdf"><Icon name="download" size={18}/>Download Resume</a>
  </>
}
function Hero(){
  return <section className="hero" id="home">
    <div className="wrap intro">
      <div className="copy">
        <h1><small>Hi, I'm </small>Anup Kumar <br/><span>Singh.</span></h1>
        <h2>Mechanical Engineering <span>/</span> Robotics</h2>
        <p>I’m a student at Marwadi University. I use SolidWorks and PTC Creo to model mechanical parts and study how they move together in an assembly.</p>
        <div className="actions"><a className="button primary" href="#projects">View Projects <Icon name="down" size={18}/></a><Resume/></div>
        <div className="meta"><Socials/><span><Icon name="pin" size={17}/>Rajkot, Gujarat</span></div>
      </div>
      <Portrait/>
    </div>
  </section>
}
const projects=[
  {
    id:'pantograph',title:'Pantograph Mechanism',tags:['PTC Creo','Mechanical design'],
    summary:'A working linkage model that transfers and scales motion.',
    detail:'I designed a pantograph in PTC Creo to study how a series of pivoting links can reproduce movement at a different scale. The model helped me explore how the geometry of a linkage determines the path of its output point.'
  },
  {
    id:'drone',title:'Quadcopter',tags:['Robotics','Assembly'],
    summary:'A basic four-rotor drone built for an academic robotics project.',
    detail:'I designed and assembled a basic quadcopter as part of my robotics coursework. Working on the physical build introduced me to the relationship between mechanical assembly, flight control and automation.'
  },
  {
    id:'arm',title:'Robotic Arm Tutor',tags:['Python','Streamlit'],
    summary:'An interactive learning app for exploring a six-axis robotic arm.',
    detail:'I worked on a Python and Streamlit application for learning about robotic arms. I also practiced setting up and running the application locally. You can try the six-axis arm tutor in your browser.',
    url:links.tutor
  }
]
function Title({label,children}){
  return <div className="heading"><div className="label">{label}</div><h2>{children}</h2></div>
}
function About(){
  return <section className="wrap split" id="about">
    <Title label="Profile">About Me</Title>
    <div>
      <p>I’m studying mechanical engineering with a specialization in robotics at Marwadi University in Rajkot. I’m interested in how the shape of a part affects the way a mechanism moves.</p>
      <p>In PTC Creo, I modeled a pantograph to study how linkages scale motion. I also work with SolidWorks and 3D printing, and I’ve used Python and Streamlit to explore robotic arms. I’m currently learning about AI and machine learning.</p>
      <a className="about-link" href="#cad">Explore my CAD models <Icon name="right" size={17}/></a>
    </div>
  </section>
}
function Projects(){
  const [selection,select]=useState(null)
  const dialog=useRef(null)
  useEffect(()=>{
    if(selection) dialog.current.showModal()
  },[selection])
  return <section id="projects" className="block wrap">
    <Title label="Portfolio">Selected Projects</Title>
    <div className="projects">{projects.map((p,i)=>
      <article className="card" key={p.id}>
        <div className={'preview '+p.id}><span>FIG. 0{i+1}</span><img src={'/'+p.id+'.webp'} alt="" loading="lazy"/></div>
        <div className="desc">
          <div className="tags">{p.tags.map(tag=><span key={tag}>{tag}</span>)}</div>
          <h3><button className="project-details" onClick={()=>select(p)} aria-haspopup="dialog">{p.title} <Icon name="upRight"/></button></h3>
          <p>{p.summary}</p>
          {p.url && <a className="live-tutor" href={p.url} target="_blank" rel="noopener noreferrer">Open live tutor <Icon name="upRight" size={16}/></a>}
        </div>
      </article>)}</div>
    <p className="note">Project illustrations are conceptual renders.</p>
    <dialog ref={dialog} aria-labelledby="project-title" onClose={()=>select(null)} onClick={e=>{if(e.target===dialog.current) dialog.current.close()}}>
      {selection && <article>
        <button className="dismiss" aria-label="Close project" onClick={()=>dialog.current.close()}><Icon name="close"/></button>
        <div className={'preview '+selection.id}><img src={'/'+selection.id+'.webp'} alt="Concept render"/></div>
        <div className="desc">
          <div className="label">{selection.tags.join(' / ')}</div>
          <h2 id="project-title">{selection.title}</h2><p>{selection.detail}</p>
          {selection.url && <a className="button primary" href={selection.url} target="_blank" rel="noopener noreferrer">Open live tutor <Icon name="upRight"/></a>}
        </div>
      </article>}
    </dialog>
  </section>
}
const skills=[
  ['cube','CAD & mechanical design','SolidWorks, PTC Creo, 3D parts, assemblies and mechanism modeling'],
  ['tool','Manufacturing','3D printing with the Anycubic Kobra 2 Neo, basic CNC G-code and SinuTrain simulation'],
  ['chip','Robotics & automation','Programmable logic controllers (PLC). Currently learning Arduino.'],
  ['code','Programming & tools','Python, C, Google Colab and Streamlit. Currently studying AI and machine learning.']
]
function Background(){
  return <>
    <section id="skills"><div className="wrap block split">
      <Title label="Toolkit">Technical Skills</Title>
      <div className="skillList">{skills.map(([icon,title,text])=>
        <div key={icon}><Icon name={icon} size={26}/><div><h3>{title}</h3><p>{text}</p></div></div>)}</div>
    </div></section>
    <section id="education" className="wrap block split">
      <Title label="Background">Education &amp; Experience</Title>
      <div className="timeline">
        <article><small>2024 – 2028 (expected)</small><h3>Marwadi University</h3><p>B.Tech in Mechanical Engineering, Robotics stream<br/>Rajkot, Gujarat · CGPA 8.03 / 10</p></article>
        <article><small>Vehicle design</small><h3>SAE Baja</h3><p>I took part in team discussions about vehicle design and how the mechanical systems of a Baja vehicle work together.</p></article>
        <article><small>2021 – 2023</small><h3>J.P.T. High School</h3><p>Class XII · 68.6%</p></article>
        <article><small>Languages</small><p>Hindi (fluent), English (intermediate), Gujarati (basic)</p></article>
      </div>
    </section>
  </>
}
function App(){
  return <>
    <a className="skip" href="#main">Skip to main content</a>
    <Header/>
    <main id="main" tabIndex={-1}><Hero/><About/><Projects/><CadGallery/><Background/></main>
    <footer id="contact"><div className="wrap">
      <Title label="Contact">Get in touch</Title>
      <p>I’m looking for a CAD design internship where I can help turn 3D models into manufacturable robotic parts and assemblies.</p>
      <a className="email" href={'mailto:'+links.email}>{links.email} <Icon name="upRight"/></a>
      <div className="end"><strong>Anup Kumar Singh</strong><Socials/><a href="#home">Back to top <Icon name="up" size={17}/></a></div>
    </div></footer>
  </>
}
export default App
