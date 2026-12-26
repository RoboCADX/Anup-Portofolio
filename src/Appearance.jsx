import {useEffect, useLayoutEffect, useRef, useState} from 'react'

const icons = {
  Light:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.6 1.6m12.8 12.8L20 20M4 20l1.6-1.6M18.4 5.6 20 4',
  Dark:'M21 14A9.3 9.3 0 0 1 10 3 9.2 9.2 0 1 0 21 14Z',
  System:'M3 4h18v13H3zM8 21h8m-4-4v4'
}
const colors = ['Blue','Violet','Teal','Amber']

function SymbolIcon({mode}) {
  return <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={icons[mode]}/>
  </svg>
}

export default function Appearance({closeNav}) {
  const [mode,setMode]=useState(document.documentElement.dataset.mode||'System')
  const [color,setColor]=useState(document.documentElement.dataset.color||'Blue')
  const [open,setOpen]=useState(false)
  const ref=useRef(null)
  const toggle=useRef(null)

  useLayoutEffect(()=>{
    const root=document.documentElement
    root.dataset.mode=mode
    root.dataset.color=color
    try { localStorage.setItem('portfolio-theme',JSON.stringify({mode,color})) } catch {}
  },[mode,color])

  useEffect(()=>{
    if(!open) return
    const close=e=>{if (!ref.current.contains(e.target)) setOpen(false)}
    document.addEventListener('pointerdown',close)
    document.addEventListener('focusin',close)
    return ()=>{
      document.removeEventListener('pointerdown',close)
      document.removeEventListener('focusin',close)
    }
  },[open])

  return <div className="appearance" ref={ref} onKeyDown={e=>{
    if(e.key==='Escape'){setOpen(false);toggle.current.focus({preventScroll:true})}
  }}>
    <button className="theme-toggle" title="Change theme" aria-label="Change theme" aria-expanded={open}
      ref={toggle} onClick={()=>{closeNav();setOpen(!open)}}>
      <SymbolIcon mode={mode}/><span>Theme</span>
    </button>
    {open&&<div className="theme-panel">
      <strong>Appearance</strong>
      <div className="modes" role="group" aria-label="Display mode">
        {Object.keys(icons).map(m=><button key={m} aria-pressed={m===mode} onClick={()=>setMode(m)}><SymbolIcon mode={m}/>{m}</button>)}
      </div>
      <strong>Color theme</strong>
      <div className="swatches" role="group" aria-label="Color theme">
        {colors.map(c=><button key={c} data-color={c} aria-pressed={c===color} onClick={()=>setColor(c)}>
          <i aria-hidden="true">{c===color?'✓':''}</i>{c}
        </button>)}
      </div>
    </div>}
  </div>
}
