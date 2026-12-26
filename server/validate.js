import {reject} from './http.js'

export async function bytesOf(file,max){
  if(!file?.size||!file.name||file.name.length>180||/[\\/:*?"<>|\x00-\x1f]/.test(file.name))reject('Choose a non-empty file with a valid name.')
  if(file.size>max)reject('File too large.',413)
  return Buffer.from(await file.arrayBuffer())
}
function gltf(buffer,standalone){
  try{
    const doc=JSON.parse(buffer.toString('utf8'))
    if(doc.asset.version!=='2.0'||!doc.meshes?.length)return false
    if(!standalone)return true
    // A public preview must be self-contained. No external resources or extensions.
    return !!doc.buffers?.length&&!doc.extensionsUsed?.length&&!/"(uri|extensions)"\s*:/.test(JSON.stringify(doc))
  }catch{return false}
}
export function validFile(ext,b,preview=false){
  const text=b.subarray(0,65536).toString('latin1')
  switch(ext){
    case 'step':case 'stp':return /^\s*ISO-10303-21\s*;/i.test(text)&&/FILE_SCHEMA\s*\(/i.test(text)&&/END-ISO-10303-21\s*;\s*$/i.test(b.subarray(-4096).toString('latin1'))
    case 'sldprt':case 'sldasm':case 'slddrw':return b.length>=512&&b.subarray(0,8).toString('hex')==='d0cf11e0a1b11ae1'
    case 'iges':case 'igs':return /^.{72}S\s*\d+/m.test(text)
    case 'dxf':return /\b0\s+SECTION\s+2\b/i.test(text)
    case 'obj':return /^\s*v\s+[-+.\d]+/m.test(text)&&/^\s*f\s+\S+/m.test(b.toString('latin1'))
    case 'stl':return (b.length>84&&84+50*b.readUInt32LE(80)===b.length)||(/^\s*solid/i.test(text)&&/facet\s+normal/i.test(text)&&/endsolid/i.test(b.subarray(-4096).toString('latin1')))
    case 'gltf':return gltf(b,false)
    case 'glb':return b.length>28&&text.startsWith('glTF')&&b.readUInt32LE(4)===2&&b.readUInt32LE(8)===b.length&&
      text.slice(16,20)==='JSON'&&b.readUInt32LE(12)<=b.length-20&&gltf(b.subarray(20,20+b.readUInt32LE(12)),preview)
    case 'png':return b.length>=45&&b.subarray(0,16).toString('hex')==='89504e470d0a1a0a0000000d49484452'&&
      [16,20].every(i=>b.readUInt32BE(i)>0&&b.readUInt32BE(i)<=2500)&&b.subarray(-8).toString('hex')==='49454e44ae426082'
    default:return false
  }
}
export function field(data,name,max){
  const value=data.get(name)
  if(typeof value!=='string'||!value.trim()||value.length>max)reject('Enter a valid '+name+'.')
  return value.trim()
}
