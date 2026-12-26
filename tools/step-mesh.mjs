// Build GLB previews on the server so mobile clients never have to parse STEP.
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {Document,NodeIO} from '@gltf-transform/core'
import initOpenCascade from 'occt-import-js'
import {isAP214} from './ap214.mjs'

let kernel
export async function stepToGLB(file,id){
  return convertStep(await readFile(file),id)
}

export async function convertStep(bytes,id){
  if(createHash('sha256').update(bytes).digest('hex')!==id || !isAP214(bytes))
    throw Error('STEP validation failed for '+id)
  const occt=await (kernel??=initOpenCascade())
  const result=occt.ReadStepFile(bytes,{
    linearUnit:'millimeter',linearDeflectionType:'bounding_box_ratio',
    linearDeflection:0.001, angularDeflection:0.4
  })
  if(!result.success || !result.meshes?.length) throw Error('STEP conversion failed for '+id)
  const doc=new Document()
  const scene=doc.createScene()
  const buffer=doc.createBuffer()
  const attribute=(type,data)=>doc.createAccessor().setType(type).setArray(data).setBuffer(buffer)
  for(const mesh of result.meshes){
    const positions=new Float32Array(mesh.attributes.position.array)
    const indices=new Uint32Array(mesh.index.array)
    if(!positions.length || !indices.length || !positions.every(Number.isFinite)
      || indices.some(n=>n>=positions.length/3)) throw Error('Invalid geometry for '+id)
    const color=mesh.color?.slice(0,3) || [0.54,0.62,0.75]
    const material=doc.createMaterial().setBaseColorFactor([...color,1])
      .setMetallicFactor(.28).setRoughnessFactor(.52).setDoubleSided(true)
    const primitive=doc.createPrimitive().setMaterial(material)
      .setAttribute('POSITION',attribute('VEC3',positions))
      .setIndices(attribute('SCALAR',indices))
    if(mesh.attributes.normal){
      primitive.setAttribute('NORMAL',attribute('VEC3',new Float32Array(mesh.attributes.normal.array)))
    }
    scene.addChild(doc.createNode().setMesh(doc.createMesh().addPrimitive(primitive)))
  }
  return new NodeIO().writeBinary(doc)
}
