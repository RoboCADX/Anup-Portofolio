import {createHash} from 'node:crypto'
import {handle,json,limit,readBody,reject} from '../server/http.js'

const submissions=new Map()

export default function contact(req,res){
  return handle(req,res,async()=>{
    if(req.method!=='POST')reject('POST required.',405)
    const data=await readBody(req,20000)
    const [name,email,message]=['name','email','message'].map(k=>typeof data[k]==='string'?data[k].trim():'')
    if(!name||name.length>80||/[\r\n<>]/.test(name)||email.length>254||
       !/^[^\s<>@,;]+@[^\s<>@,;]+\.[^\s<>@,;]+$/.test(email)||!message||message.length>3000)
      reject('Enter your name, a valid email address and a message.')

    const env=req.portfolioEnv||process.env
    const [service_id,template_id,user_id]=['SERVICE_ID','TEMPLATE_ID','PUBLIC_KEY']
      .map(k=>env['VITE_EMAILJS_'+k]?.trim())
    if(!service_id||!template_id||!user_id)reject('The contact form is not configured yet.',503)
    const template_params={name,email,message}
    const now=Date.now()
    for(const [id,until] of submissions)if(until<=now)submissions.delete(id)
    const id=createHash('sha256').update(JSON.stringify(template_params)).digest('hex')
    if(submissions.has(id))reject('This message was already submitted. Please wait before sending it again.',409)

    // EmailJS accepts submissions from the visitor's browser. A preflight
    // only authorizes an attempt and must never indicate successful sending.
    limit(req,res,'contact',5)
    submissions.set(id,now+30000)
    json(res,{submission:{service_id,template_id,user_id,template_params}},202)
  })
}
