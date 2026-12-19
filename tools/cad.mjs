import { createHash, randomUUID } from 'node:crypto'
import { checkOwner, signIn } from './cad-owner.mjs'
import { isAP214 } from './ap214.mjs'
import { promises as fs, createReadStream } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../static/cad/', import.meta.url))
const portrait = path.join(root,'portrait.png')
async function portraitInfo() {
  const stat = await fs.stat(portrait).catch(()=>null)
  return {version:stat?.mtimeMs || null}
}
const maxSize = 100 * 1024 * 1024
const formats = new Set(['step','stp'])
const reject = (message,status=400) => { throw Object.assign(new Error(message),{ status }) }

async function catalog() {
  await fs.mkdir(root,{recursive:true})
  const dirs = (await fs.readdir(root)).filter(id=>/^[a-f0-9]{64}$/.test(id))
  const files = await Promise.all(dirs.map(async id=>
    JSON.parse(await fs.readFile(path.join(root,id,'meta.json'),'utf8'))
  ))
  return files.sort((a,b)=>b.added-a.added)
}

export async function saveModel(name,bytes,title='',image=null) {
  const ext=path.extname(name).slice(1).toLowerCase()
  if (!formats.has(ext) || name.length>180 || /[\\/:*?"<>|\x00-\x1f]/.test(name) || name.startsWith('~$'))
    reject('Choose a STEP AP214 file with a .step or .stp extension.')
  if (!bytes.length) reject('This file is empty.')
  if (bytes.length>maxSize) reject('Each CAD file must be 100 MB or smaller.',413)
  if (!isAP214(bytes)) reject('Expected a STEP AP214 file with the AUTOMOTIVE_DESIGN schema.')
  const id=createHash('sha256').update(bytes).digest('hex')
  const dir=path.join(root,id)
  if (await fs.stat(dir).catch(()=>null)) reject('This model is already in the gallery.',409)
  await fs.mkdir(root,{recursive:true})
  const staging=path.join(root,'.upload-'+randomUUID())
  await fs.mkdir(staging)
  try {
    const target=path.join(staging,'model.'+ext)
    await fs.writeFile(target,bytes)
    const png=path.join(staging,'preview.png')
    let hasPreview=false
    if (image) {
      if (image.length>5*1024*1024 || !image.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))) reject('Invalid preview image.')
      await fs.writeFile(png,image)
      hasPreview=true
    }
    const item={id,name,ext,format:'STEP AP214',title:title.trim().slice(0,90)||name.slice(0,-ext.length-1).replaceAll('_',' '),
      size:bytes.length,added:Date.now(),hasPreview}
    await fs.writeFile(path.join(staging,'meta.json'),JSON.stringify(item,null,2))
    // Publish a complete directory atomically. Never replace another version.
    try { await fs.rename(staging,dir) }
    catch (error) {
      if (await fs.stat(dir).catch(()=>null)) reject('This model is already in the gallery.',409)
      throw error
    }
    return item
  } finally {
    await fs.rm(staging,{recursive:true,force:true})
  }
}

function local(req) {
  return ['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)
    && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host||'')
}

async function handle(req,res,next) {
  const route=req.url.split('?')[0]
  if (!route.startsWith('/cad/')) return next()
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Cache-Control','no-store')
  const json=(data,status=200)=>{
    res.writeHead(status,{'Content-Type':'application/json'})
    res.end(JSON.stringify(data))
  }
  try {
    if (route==='/cad/portrait.json' && req.method==='GET') return json(await portraitInfo())
    if (route==='/cad/portrait.png' && req.method==='GET') {
      if (!(await portraitInfo()).version) return json({error:'Photo unavailable.'},404)
      res.setHeader('Content-Type','image/png')
      createReadStream(portrait).on('error',()=>res.destroy()).pipe(res)
      return
    }
    if (route==='/cad/index.json' && req.method==='GET') {
      if(local(req)) res.setHeader('X-CAD-Upload','local')
      return json(await catalog())
    }
    if (['/cad/upload','/cad/unlock','/cad/lock','/cad/portrait'].includes(route) && req.method==='POST') {
      const origin=(req.socket.encrypted?'https':'http')+'://'+req.headers.host
      if(!local(req) || req.headers.origin!==origin || req.headers['x-cad-upload']!=='1')
        reject('Uploads require a local owner session.',403)
      if(route==='/cad/unlock'){
        const size=Number(req.headers['content-length'])
        if(!Number.isSafeInteger(size)||size<1||size>1024) reject('Enter your password.')
        const chunks=[]
        for await (const chunk of req) chunks.push(chunk)
        const session=await signIn(Buffer.concat(chunks).toString('utf8'))
        if(!session) reject('Incorrect owner password.',401)
        return json(session)
      }
      const lock=route==='/cad/lock'
      if(!await checkOwner(req.headers.authorization,lock)) reject('Sign in with your owner password.',401)
      if(lock) return json({locked:true})
      const length=Number(req.headers['content-length'])
      if(route==='/cad/portrait'){
        if(!Number.isSafeInteger(length)||length<4||length>10*1024*1024) reject('Photo too large.',413)
        const chunks=[]
        for await (const chunk of req) chunks.push(chunk)
        const bytes=Buffer.concat(chunks)
        if(req.headers['content-type']!=='image/png'||bytes.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')
          reject('Invalid PNG photo.')
        const tmp=portrait+'.'+randomUUID()
        await fs.writeFile(tmp,bytes,{flag:'wx'})
        await fs.rename(tmp,portrait)
        return json(await portraitInfo())
      }
      if(!Number.isSafeInteger(length) || length<1 || length>maxSize+6*1024*1024) reject('Upload exceeds the size limit.',413)
      const data=await new Request('http://localhost/cad/upload',{
        method:'POST',headers:{'Content-Type':req.headers['content-type']||''},body:req,duplex:'half'
      }).formData().catch(()=>reject('Invalid upload.'))
      const file=data.get('file'), image=data.get('preview')
      if (!file?.name || typeof file.arrayBuffer!=='function') reject('Select a CAD file.')
      const item=await saveModel(file.name,Buffer.from(await file.arrayBuffer()),String(data.get('title')||''),
        image?.size?Buffer.from(await image.arrayBuffer()):null)
      return json(item,201)
    }
    const mesh=route.match(/^\/cad\/([a-f0-9]{64})\/model\.glb$/)
    if(mesh && req.method==='GET'){
      const item=(await catalog()).find(m=>m.id===mesh[1])
      if(!item) reject('Unknown model.',404)
      const {stepToGLB}=await import('./step-mesh.mjs')
      const glb=await stepToGLB(path.join(root,item.id,'model.'+item.ext),item.id)
      res.setHeader('Content-Type','model/gltf-binary')
      return res.end(glb)
    }
    // In preview mode, include models added since the last static build.
    const match=route.match(/^\/cad\/([a-f0-9]{64})\/(model\.ste?p|preview\.png)$/)
    if (match && (req.method==='GET'||req.method==='HEAD')) {
      const file=path.join(root,match[1],match[2])
      const stat=await fs.stat(file)
      if (match[2]!=='preview.png') {
        const meta=JSON.parse(await fs.readFile(path.join(root,match[1],'meta.json'),'utf8'))
        res.setHeader('Content-Disposition',"attachment; filename*=UTF-8''"+encodeURIComponent(meta.name))
      }
      res.setHeader('Content-Type',match[2]==='preview.png'?'image/png':'application/octet-stream')
      res.setHeader('Content-Length',stat.size)
      if(req.method==='HEAD') return res.end()
      createReadStream(file).on('error',()=>res.destroy()).pipe(res)
      return
    }
    json({error:'File unavailable.'},404)
  } catch(error) {
    json({error:error.status?error.message:'Could not access the CAD library.'},error.status||500)
  }
}

function mount(server) { server.middlewares.use(handle) }
export default function cadLibrary() {
  return {
    name:'portfolio-cad',
    configureServer:mount,
    configurePreviewServer:mount,
    async generateBundle(){
      this.emitFile({type:'asset',fileName:'cad/portrait.json',source:JSON.stringify(await portraitInfo())})
      const models=await catalog()
      const {stepToGLB}=await import('./step-mesh.mjs')
      for(const {id,ext} of models){
        const source=await stepToGLB(path.join(root,id,'model.'+ext),id)
        this.emitFile({type:'asset',fileName:'cad/'+id+'/model.glb',source})
      }
      this.emitFile({type:'asset',fileName:'cad/index.json',source:JSON.stringify(models)})
    }
  }
}
