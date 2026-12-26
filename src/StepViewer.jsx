import {useEffect,useRef,useState} from 'react'
import * as THREE from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'

export default function StepViewer({model, onClose}){
  const canvas=useRef(null)
  const controls=useRef(null)
  const [status,setStatus]=useState('loading')
  useEffect(()=>{
    let active=true, renderer, observer, orbit, scene
    const request=new AbortController()
    const load=async()=>{
      const response=await fetch('/api/cad?action=mesh&id='+model.id,{signal:request.signal})
      if(!response.ok) throw Error('Model unavailable')
      const {scene:part}=await new GLTFLoader().parseAsync(await response.arrayBuffer(),'')
      if(!active) return
      const surface=canvas.current
      renderer=new THREE.WebGLRenderer({canvas:surface,antialias:true,alpha:true})
      renderer.setPixelRatio(Math.min(window.devicePixelRatio,2))
      const camera=new THREE.PerspectiveCamera(38,1,.01,100)
      scene=new THREE.Scene()
      const box=new THREE.Box3().setFromObject(part)
      const radius=box.getSize(new THREE.Vector3()).length()/2
      if(!Number.isFinite(radius)||!radius) throw Error('Empty model')
      part.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-1/radius)
      part.scale.setScalar(1/radius)
      scene.add(part,new THREE.HemisphereLight(0xffffff,0xb8c7e4,1.55))
      const light=new THREE.DirectionalLight(0xffffff,2.4)
      light.position.set(3,5,4)
      const rim=new THREE.DirectionalLight(0xcbdcff,1.8)
      rim.position.set(-3,2,-4)
      scene.add(light,rim)
      camera.position.set(1.8,1.45,2.6)
      orbit=new OrbitControls(camera,surface)
      controls.current=orbit
      orbit.enablePan=false
      orbit.minDistance=.45
      orbit.maxDistance=12
      orbit.update()
      orbit.saveState()
      const render=()=>renderer.render(scene,camera)
      orbit.addEventListener('change',render)
      const resize=()=>{
        const {clientWidth:w,clientHeight:h}=surface
        if(!w||!h)return
        camera.aspect=w/h
        camera.updateProjectionMatrix()
        renderer.setSize(w,h,false)
        render()
      }
      observer=new ResizeObserver(resize)
      observer.observe(surface)
      resize()
      setStatus('ready')
    }
    load().catch(()=>{if(active)setStatus('error')})
    return ()=>{
      active=false
      request.abort()
      observer?.disconnect()
      orbit?.dispose()
      controls.current=null
      scene?.traverse(object=>{
        if(!object.isMesh)return
        object.geometry.dispose()
        for(const material of [object.material].flat()){
          for(const v of Object.values(material))if(v?.isTexture)v.dispose()
          material.dispose()
        }
      })
      renderer?.dispose()
    }
  },[model.id])

  return <div className="step-view">
    <canvas ref={canvas} tabIndex={0} data-status={status} aria-label={model.title+' in 3D. Use arrow keys to rotate and plus or minus to zoom.'}
      onKeyDown={e=>{
        const orbit=controls.current
        if(!orbit||!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','+','=','-','Home'].includes(e.key)) return
        e.preventDefault()
        if(e.key==='Home') return orbit.reset()
        const p=new THREE.Spherical().setFromVector3(orbit.object.position)
        if(e.key==='ArrowLeft') p.theta-=.2
        if(e.key==='ArrowRight') p.theta+=.2
        if(e.key==='ArrowDown') p.phi+=.2
        if(e.key==='ArrowUp') p.phi-=.2
        if(e.key==='-') p.radius*=1.2
        if(e.key==='+'||e.key==='=') p.radius/=1.2
        orbit.object.position.setFromSpherical(p.makeSafe())
        orbit.update()
      }}/>
    {status!=='ready'&&<p role="status">{status==='loading'?'Loading 3D model…':'3D view unavailable. Select Show preview to see the thumbnail.'}</p>}
    <div className="step-controls">
      <button onClick={onClose}>Show preview</button>
      {status==='ready'&&<button onClick={()=>controls.current?.reset()}>Reset view</button>}
    </div>
  </div>
}
