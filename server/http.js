export function reject(message,status=400){
  throw Object.assign(new Error(message),{httpStatus:status})
}
export function json(res,value,status=200){
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'})
  res.end(JSON.stringify(value))
}
export async function handle(req,res,action){
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  try{
    if(req.method==='POST'){
      const origin=req.headers.origin
      const scheme=process.env.VERCEL?'https':'http'
      if(origin!==scheme+'://'+req.headers.host)reject('Invalid request origin.',403)
    }
    await action()
  }catch(error){
    if(res.headersSent)return res.destroy()
    json(res,{error:error.httpStatus?error.message:'Service unavailable. Please try again.'},error.httpStatus||503)
  }
}

export async function readBody(req,max,form=false){
  const type=req.headers['content-type']||''
  if(!type.startsWith(form?'multipart/form-data;':'application/json'))reject('Invalid content type.',415)
  if(Number(req.headers['content-length'])>max)reject('Request too large.',413)
  const chunks=[]
  let size=0
  for await(const chunk of req){
    size+=chunk.length
    if(size>max)reject('Request too large.',413)
    chunks.push(chunk)
  }
  const bytes=Buffer.concat(chunks)
  try{
    if(form)return await new Response(bytes,{headers:{'Content-Type':type}}).formData()
    const data=JSON.parse(bytes.toString('utf8'))
    if(data && typeof data==='object')return data
  }catch{}
  reject('Invalid request.')
}

const attempts=new Map()
export function clientAddress(req){
  const forwarded=process.env.VERCEL&&(req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip'])
  return forwarded?forwarded.split(',')[0].trim():req.socket.remoteAddress
}
export function limit(req,res,route,count){
  const id=route+':'+clientAddress(req)
  const now=Date.now()
  for(const [key,item] of attempts)if(item.until<=now)attempts.delete(key)
  const item=attempts.get(id)||{count:0,until:now+60000}
  if(item.count>=count){
    const seconds=Math.max(1,Math.ceil((item.until-now)/1000))
    res.setHeader('Retry-After',String(seconds))
    reject('Too many '+route+' attempts. Try again in '+seconds+' seconds.',429)
  }
  item.count++
  attempts.set(id,item)
}
