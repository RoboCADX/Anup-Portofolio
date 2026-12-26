import {reject} from './http.js'

// Only the publishable key and, for privileged calls, the signed-in user's JWT.
// No service role: every Data API and Storage operation is subject to RLS.
export function supabase(req,token){
  const env=req.portfolioEnv||process.env
  const url=env.VITE_SUPABASE_URL?.trim().replace(/\/$/,'')
  const key=env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  return async function request(path,method='GET',data,headers={}){
    if(!url||!key)reject('Supabase is not configured.',503)
    const binary=Buffer.isBuffer(data)
    // A large STEP download can take longer than a JSON request. Only retry reads.
    const timeout=path.startsWith('/storage/')?120000:25000
    const send=()=>fetch(url+path,{
      method,redirect:'error',signal:AbortSignal.timeout(timeout),
      headers:{apikey:key,...(token?{Authorization:'Bearer '+token}:{}),
        ...(data===undefined?{}:{'Content-Type':binary?'application/octet-stream':'application/json'}),...headers},
      body:binary?data:JSON.stringify(data)
    })
    let result
    try{result=await send()}
    catch(error){
      if(method!=='GET'||!(error instanceof TypeError||error.name==='TimeoutError'))throw error
    }
    if(method==='GET'&&(!result||[502,503,504].includes(result.status))){
      await result?.body?.cancel()
      result=await send()
    }
    if(result.ok)return result
    if(result.status===429)reject('Too many requests. Please try again later.',429)
    const error=await result.json().catch(()=>({}))
    if(['PGRST205','PGRST202'].includes(error.code)){
      reject('Run the portfolio migration in Supabase first.',503)
    }
    if(path.startsWith('/auth/')||result.status===401)reject('Sign-in failed or expired. Check your account and try again.',401)
    if(result.status===403)reject('Owner access required.',403)
    reject('Supabase could not complete this operation.',502)
  }
}
