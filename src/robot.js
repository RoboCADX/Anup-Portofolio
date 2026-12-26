import * as T from 'three'
import {OrbitControls} from 'three/examples/jsm/controls/OrbitControls.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'

export function mountArm(canvas){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
  renderer.shadowMap.enabled=true
  renderer.toneMapping=T.ACESFilmicToneMapping
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(37,1,.1,60)
  const orbit=new OrbitControls(camera,canvas)
  orbit.enablePan=false
  orbit.maxPolarAngle=Math.PI*.49
  orbit.target.set(.48,1.95,0)
  const room=new RoomEnvironment()
  const generator=new T.PMREMGenerator(renderer)
  const env=generator.fromScene(room)
  scene.environment=env.texture
  room.dispose()
  generator.dispose()
  const key=new T.DirectionalLight()
  key.position.set(4,7,4)
  key.castShadow=true
  key.shadow.mapSize.set(1024,1024)
  key.shadow.normalBias=.015
  const rim=new T.DirectionalLight()
  rim.position.set(-3,3,-4)
  const fill=new T.HemisphereLight()
  scene.add(key,rim,fill)

  const white=new T.Color()
  const metal=(color,metalness=.72,roughness=.3)=>new T.MeshStandardMaterial({color,metalness,roughness})
  const paint=metal(white,.38,.25), steel=metal(0xc5ccda,.88), dark=metal(0x24293b), rubber=metal(0x101321,.15,.6)
  const glow=new T.MeshBasicMaterial({toneMapped:false})
  function place(parent,object,x,y,z){
    object.position.set(x,y,z)
    parent.add(object)
    return object
  }
  const group=(p,x=0,y=0,z=0)=>place(p,new T.Group(),x,y,z)
  function mesh(p,geometry,material,x,y,z){
    const m=place(p,new T.Mesh(geometry,material),x,y,z)
    m.castShadow=m.receiveShadow=true
    return m
  }
  const box=(p,w,h,d,m,x,y,z)=>mesh(p,new RoundedBoxGeometry(w,h,d,2,Math.min(.08,w/5,h/5,d/5)),m,x,y,z)
  function drum(p,r,h,m,x,y,z,axis='y',segments=40){
    const part=mesh(p,new T.CylinderGeometry(r,r,h,segments),m,x,y,z)
    if(axis==='z')part.rotation.x=Math.PI/2
    if(axis==='x')part.rotation.z=Math.PI/2
    return part
  }
  function bearing(p,r,depth){
    drum(p,r,depth,paint,0,0,0,'z')
    for(const sign of [-1,1]){
      const z=depth/2*sign
      drum(p,r*.84,.07,dark,0,0,z,'z')
      drum(p,r*.67,.08,steel,0,0,z+sign*.03,'z')
      drum(p,r*.44,.09,dark,0,0,z+sign*.05,'z')
      for(let i=0;i<6;i++){
        const a=i*Math.PI/3
        drum(p,r*.055,.04,rubber,r*.56*Math.cos(a),r*.56*Math.sin(a),z+.07*sign,'z',6)
      }
    }
  }
  // Each child frame has its origin on the physical joint axis.
  drum(scene,1.75,.09,dark,0,-.09,0)
  drum(scene,1.68,.02,glow,0,-.04,0)
  drum(scene,1.64,.045,dark,0,-.015,0)
  drum(scene,.86,.16,steel,0,.08,0)
  drum(scene,.68,.28,rubber,0,.28,0)
  for(let i=0;i<10;i++)drum(scene,.045,.07,dark,.77*Math.cos(i*Math.PI/5),.18,.77*Math.sin(i*Math.PI/5),'y',6)
  const base=group(scene,0,.42)
  drum(base,.7,.23,paint,0,.08,0)
  box(base,.82,.58,.89,paint,0,.35,0)
  const shoulder=group(base,0,.65)
  bearing(shoulder,.48,1)
  box(shoulder,.59,1.94,.6,paint,0,.98,0)
  for(const sign of [-1,1]){
    box(shoulder,.28,1.14,.045,dark,0,1.02,.307*sign)
    box(shoulder,.055,.83,.055,steel,.02,1.02,.324*sign)
  }
  const elbow=group(shoulder,0,2.02)
  bearing(elbow,.39,.82)
  box(elbow,.95,.53,.52,paint,.41,0,0)
  box(elbow,.49,.4,.44,dark,-.42,0,0)
  for(let i=0;i<5;i++)box(elbow,.04,.34,.49,steel,-.63+i*.075,0,0)
  const roll=group(elbow,.85)
  drum(roll,.315,.22,dark,0,0,0,'x')
  drum(roll,.284,.94,paint,.49,0,0,'x')
  drum(roll,.29,.085,steel,.79,0,0,'x')
  box(roll,.56,.43,.42,paint,1,0,0)
  const wrist=group(roll,1.26)
  bearing(wrist,.255,.47)
  drum(wrist,.17,.4,steel,.23,0,0,'x')
  const tool=group(wrist,.44)
  drum(tool,.2,.1,dark,0,0,0,'x')
  box(tool,.19,.49,.22,steel,.14,0,0)
  const jaws=[-1,1].map(sign=>{
    const finger=group(tool,.19)
    box(finger,.33,.072,.13,dark,.16,0,0)
    box(finger,.08,.1,.14,steel,.33,-.024*sign,0)
    return finger
  })
  const cable=new T.CatmullRomCurve3([[-.32,.07,-.32],[-.61,.48,-.32],[-.47,1.5,-.3],[-.49,1.96,-.28],[-.22,2.22,-.22]].map(v=>new T.Vector3(...v)))
  mesh(shoulder,new T.TubeGeometry(cable,32,.048,8),rubber,0,0,0)
  let paused=true,visible=false,frame=0,last=0,t=0
  function pose(){
    base.rotation.y=-.24+.69*Math.sin(t*.55)
    shoulder.rotation.z=.32+.21*Math.cos(t*.78)
    elbow.rotation.z=-shoulder.rotation.z+.18+.34*Math.sin(t*.78)
    roll.rotation.x=.5*Math.sin(t*1.35)
    wrist.rotation.z=-1.17+.32*Math.cos(t*.78)
    tool.rotation.x=1.1*Math.sin(t*.82)
    jaws.forEach((jaw,i)=>jaw.position.y=(i?1:-1)*(.132+.045*Math.cos(t*1.56)))
  }
  const draw=()=>renderer.render(scene,camera)
  function animate(now){
    if(now-last>31){
      t+=Math.min(.06,(now-last)/1000)
      last=now
      pose()
      draw()
    }
    frame=requestAnimationFrame(animate)
  }
  function sync(){
    cancelAnimationFrame(frame)
    if(visible&&!paused)frame=requestAnimationFrame(animate)
  }
  const watch=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync()})
  watch.observe(canvas)
  orbit.addEventListener('change',draw)
  function reset(){
    const distance=8.5/Math.min(1,camera.aspect)
    camera.position.set(3,2.45,9).setLength(distance).add(orbit.target)
    orbit.minDistance=4
    orbit.maxDistance=distance*1.7
    orbit.update()
    draw()
  }
  function resize(){
    const {clientWidth:w,clientHeight:h}=canvas
    if(!w||!h)return
    renderer.setSize(w,h,false)
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    reset()
  }
  // Read the resolved CSS accent, including light-dark(), without duplicating the palette.
  const systemDark=matchMedia('(prefers-color-scheme: dark)')
  function applyTheme(){
    const style=getComputedStyle(canvas)
    const night=style.colorScheme==='dark'||(style.colorScheme.includes(' ')&&systemDark.matches)
    const accent=glow.color.setStyle(style.color)
    paint.color.setStyle(style.getPropertyValue('--solid').trim()).lerp(accent,night ? .14 : 0)
    key.color.copy(accent).lerp(white,.93)
    key.intensity=night?3.2:2.6
    rim.color.copy(accent).lerp(white,.1)
    rim.intensity=night?5:3.5
    fill.color.copy(accent).lerp(white,.82)
    fill.groundColor.copy(accent).multiplyScalar(.32)
    fill.intensity=night?1.25:1
    draw() // Repaint even when paused, preserving the camera and joint positions.
  }
  const themeObserver=new MutationObserver(applyTheme)
  themeObserver.observe(document.documentElement,{attributeFilter:['data-mode','data-color']})
  systemDark.addEventListener('change',applyTheme)
  pose()
  applyTheme()
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  return {pause(value){paused=value;sync()},reset,dispose(){
    cancelAnimationFrame(frame)
    themeObserver.disconnect()
    systemDark.removeEventListener('change',applyTheme)
    observer.disconnect()
    watch.disconnect()
    orbit.dispose()
    scene.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}})
    key.shadow.dispose()
    env.dispose()
    renderer.dispose()
  }}
}
