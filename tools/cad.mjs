import {promises as fs} from 'node:fs'
import {join} from 'node:path'
import {loadEnv} from 'vite'
import {cadHandler} from '../api/cad.js'
import contact from '../api/contact.js'
import {createHash} from 'node:crypto'
import {isAP214} from './ap214.mjs'
import {authorize} from '../server/owner.js'
import {seedRoot,seeds} from '../server/storage.js'
import {handle,json,readBody,reject} from '../server/http.js'
import {bytesOf,validFile} from '../server/validate.js'

const portrait=join(process.cwd(),'static/cad/portrait.png')
async function portraitInfo(){
  return {version:(await fs.stat(portrait).catch(()=>null))?.mtimeMs||null}
}
async function prepare(){
  const {stepToGLB}=await import('./step-mesh.mjs')
  for(const m of await seeds()){
    const dir=join(seedRoot,m.id)
    const bytes=await stepToGLB(join(dir,m.source),m.id)
    await fs.writeFile(join(dir,m.mesh),bytes)
  }
}

async function localMesh(bytes){
  if(!isAP214(bytes))return null
  const {convertStep}=await import('./step-mesh.mjs')
  return convertStep(bytes,createHash('sha256').update(bytes).digest('hex'))
}

function mount(server){
  const env=loadEnv(server.config.mode,process.cwd(),['VITE_EMAILJS_','VITE_SUPABASE_'])
  server.middlewares.use(async(req,res,next)=>{
    const route=req.url.split('?')[0]
    if(!['/api/cad','/api/contact','/api/portrait','/cad/portrait.json'].includes(route))return next()
    if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||
      !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(req.headers.host||''))return json(res,{error:'Local access only.'},403)
    req.portfolioEnv=env
    if(route==='/api/contact')return contact(req,res)
    if(route==='/api/cad')return cadHandler(req,res,true,localMesh)
    return handle(req,res,async()=>{
      if(route==='/cad/portrait.json')return json(res,await portraitInfo())
      if(req.method!=='POST')reject('POST required.',405)
      await authorize(req,res,true)
      const form=await readBody(req,2200000,true)
      const bytes=await bytesOf(form.get('portrait'),2000000)
      if(!validFile('png',bytes))reject('Invalid photo.')
      await fs.writeFile(portrait,bytes)
      json(res,await portraitInfo())
    })
  })
}

export default function cadLibrary(){
  return {
    name:'portfolio-cad',
    async configureServer(server){
      const files=await Promise.all((await seeds()).map(m=>fs.stat(join(seedRoot,m.id,m.mesh)).catch(()=>null)))
      if(files.includes(null))await prepare()
      mount(server)
    },
    configurePreviewServer:mount,
    async generateBundle(){
      this.emitFile({type:'asset',fileName:'cad/portrait.json',source:JSON.stringify(await portraitInfo())})
      await prepare()
    }
  }
}