import {promises as fs} from 'node:fs'
import {join} from 'node:path'
import {reject} from './http.js'

export const seedRoot=join(process.cwd(),'library')
const table='/rest/v1/cad_models'
const bucket='/storage/v1/object/portfolio-cad'
const seedId=/^[a-f0-9]{64}$/

export async function seeds(){
  const dirs=(await fs.readdir(seedRoot)).filter(id=>seedId.test(id))
  return Promise.all(dirs.map(async id=>{
    const m=JSON.parse(await fs.readFile(join(seedRoot,id,'meta.json'),'utf8'))
    return {...m,visible:true,download:m.download===true,mesh:'model.glb',thumbnail:'preview.png',source:'model.'+m.ext}
  }))
}

export async function catalog(request){
  const rows=[]
  for(let offset=0;;){
    const result=await request(table+'?select=data&order=id&limit=500&offset='+offset)
    const page=await result.json()
    rows.push(...page.map(row=>row.data))
    if(page.length<500)return rows.sort((a,b)=>b.added-a.added)
    offset+=page.length
  }
}
export async function saveRecord(item,request){
  await request(table,'POST',{id:item.id,data:item},{Prefer:'resolution=merge-duplicates'})
}
export async function deleteRecord(id,request){
  await request(table+'?id=eq.'+encodeURIComponent(id),'DELETE')
}

export const bundled=name=>['model.step','model.stp','model.glb','preview.png'].includes(name)
function objectName(name){
  if(!/^[a-f0-9-]{36}\.[a-z0-9]+$/.test(name))reject('Invalid asset name.',400)
  return name
}
export async function readAsset(id,name,request){
  if(bundled(name)){
    if(!seedId.test(id))reject('Unknown model.',404)
    return fs.readFile(join(seedRoot,id,name))
  }
  const response=await request('/storage/v1/object/authenticated/portfolio-cad/'+objectName(name))
  return Buffer.from(await response.arrayBuffer())
}
export async function putAsset(name,bytes,request){
  await request(bucket+'/'+objectName(name),'POST',bytes)
}
export async function removeAsset(name,request){
  if(!name||bundled(name))return
  await request(bucket,'DELETE',{prefixes:[objectName(name)]})
}
