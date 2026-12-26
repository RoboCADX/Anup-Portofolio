import {randomUUID} from 'node:crypto'
import {handle,json,readBody,reject} from '../server/http.js'
import {authorize,login} from '../server/owner.js'
import {supabase} from '../server/supabase.js'
import {bundled,deleteRecord,catalog,putAsset,readAsset,removeAsset,saveRecord} from '../server/storage.js'
import {bytesOf,field,validFile} from '../server/validate.js'

function publicView(m){
  const {id,name,title,software,format,size,description,download,visible,ext}=m
  return {id,name,title,software,format,size,description,download,visible,ext,bundled:[m.source,m.thumbnail,m.mesh].some(bundled),hasPreview:!!m.thumbnail,interactive:!!m.mesh}
}

async function serve(res,m,kind,request){
  const file={download:m.download&&m.source,preview:m.thumbnail,mesh:m.mesh}[kind]
  if(!m.visible||typeof file!=='string')reject('File unavailable.',404)
  const bytes=await readAsset(m.id,file,request)
  if(kind==='download')res.setHeader('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(m.name))
  res.setHeader('Content-Type',{preview:'image/png',mesh:'model/gltf-binary',download:'application/octet-stream'}[kind])
  for(let i=0;i<bytes.length;i+=65536)res.write(bytes.subarray(i,i+65536))
  res.end()
}

async function save(data,existing,request,convert){
  const item={...(existing||{id:randomUUID(),added:Date.now()}),
    title:field(data,'title',90),description:field(data,'description',350),software:field(data,'software',60),
    visible:data.has('visible'),download:data.has('download')}
  const pending=[]
  async function file(key,fieldName,type,max,required){
    const value=data.get(fieldName)
    if(!value?.name&&!required)return
    const bytes=await bytesOf(value,max)
    const ext=value.name.split('.').pop().toLowerCase()
    if(!value.name.includes('.')||ext!==type||(key==='source'&&ext==='png')||!validFile(ext,bytes,key==='mesh'))
      reject('Invalid '+fieldName+' file. Check its format and contents.')
    if(key==='source')Object.assign(item,{name:value.name,size:bytes.length,ext,format:ext.toUpperCase()})
    item[key]=randomUUID()+'.'+ext
    pending.push({name:item[key],bytes})
  }
  await file('source','model',data.get('format'),4000000,!existing)
  await file('thumbnail','thumbnail','png',2000000,!existing)
  await file('mesh','preview','glb',4000000,false)
  if(data.has('removePreview')){
    if(data.get('preview')?.size)reject('Choose a replacement or remove the preview, not both.')
    delete item.mesh
  }
  if(convert&&!existing&&!item.mesh&&['step','stp'].includes(item.ext)){
    const bytes=await convert(pending[0].bytes).catch(()=>null)
    if(bytes&&bytes.length<=12000000){
      item.mesh=randomUUID()+'.glb'
      pending.push({name:item.mesh,bytes})
    }
  }
  return persist(item,pending,existing,request)
}

async function persist(item,pending,existing,request,verify=false){
  const written=[]
  try{
    for(const asset of pending){
      await putAsset(asset.name,asset.bytes,request)
      written.push(asset.name)
    }
    // A bundled model stays usable until every cloud copy matches the original.
    if(verify){
      for(const {name,bytes} of pending){
        const stored=await readAsset(item.id,name,request)
        if(!stored.equals(bytes))reject('Storage verification failed. The bundled model is unchanged.',502)
      }
    }
    await saveRecord(item,request)
  }catch(error){
    await Promise.allSettled(written.map(name=>removeAsset(name,request)))
    throw error
  }
  if(existing){
    const replaced=['source','thumbnail','mesh'].filter(k=>item[k]!==existing[k])
    await Promise.all(replaced.map(k=>removeAsset(existing[k],request)))
  }
  return publicView(item)
}

export function cadHandler(req,res,local=false,convert){
  return handle(req,res,async()=>{
    const params=new URL(req.url,'http://localhost').searchParams
    const action=params.get('action')||'list'
    const id=params.get('id')
    if(req.method==='GET'&&action!=='manage'&&action!=='session'){
      const guest=supabase(req)
      const models=await catalog(guest)
      if(action==='list')return json(res,models.filter(m=>m.visible).map(publicView))
      const m=models.find(m=>m.id===id)
      if(!m||!['preview','mesh','download'].includes(action))reject('File unavailable.',404)
      return serve(res,m,action,guest)
    }
    if(req.method==='POST'&&action==='login'){
      return json(res,await login(req,res,await readBody(req,2048),local))
    }
    if(req.method==='POST'&&action==='logout'){
      await authorize(req,res,local,{logout:true})
      return json(res,{locked:true})
    }
    const checkingSession=req.method==='GET'&&action==='session'
    const {request,session}=await authorize(req,res,local,{optional:checkingSession})
    if(checkingSession)return json(res,session)
    if(req.method==='GET'&&action==='manage')return json(res,(await catalog(request)).map(publicView))
    if(req.method!=='POST')reject('POST required.',405)
    const existing=(await catalog(request)).find(m=>m.id===id)
    if(id&&!existing)reject('Unknown model.',404)
    if(action==='delete'&&existing){
      await deleteRecord(id,request)
      await Promise.all([existing.source,existing.thumbnail,existing.mesh].map(name=>removeAsset(name,request)))
      return json(res,{deleted:true})
    }
    if(action==='import'&&existing){
      const item={...existing}
      const pending=[]
      for(const field of ['source','thumbnail','mesh']){
        const name=item[field]
        if(!bundled(name))continue
        item[field]=randomUUID()+'.'+name.split('.').pop()
        pending.push({name:item[field],bytes:await readAsset(id,name,request)})
      }
      if(!pending.length)return json(res,publicView(existing))
      return json(res,await persist(item,pending,existing,request,true))
    }
    if(action!=='save')reject('Unknown action.',404)
    const data=await readBody(req,4400000,true)
    return json(res,await save(data,existing,request,convert))
  })
}
export default function cad(req,res){return cadHandler(req,res,false)}
