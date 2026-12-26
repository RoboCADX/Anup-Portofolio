import {limit,reject} from './http.js'
import {supabase} from './supabase.js'

const ownerUID='240b6aaf-71c8-4a01-ac4d-e8cc74193a87'
const cookieName=local=>local?'portfolio_owner':'__Host-portfolio_owner'
function setCookie(res,local,token='',seconds=0){
  res.setHeader('Set-Cookie',cookieName(local)+'='+token+'; Path=/; HttpOnly; SameSite=Strict; Max-Age='+
    seconds+(local?'':'; Secure'))
}

async function assertOwner(request,token){
  // Verify with Supabase before reading claims. The RPC also checks the live session.
  const response=await request('/rest/v1/rpc/is_cad_owner','POST',{})
  let claims
  try{claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString())}
  catch{reject('Invalid session. Please sign in again.',401)}
  if(await response.json()!==true||claims?.sub!==ownerUID)reject('This account is not the authorized portfolio owner.',403)
  if(!Number.isSafeInteger(claims.exp)||claims.exp*1000<=Date.now())reject('Session expired. Please sign in again.',401)
  return claims.exp*1000
}

export async function login(req,res,credentials,local){
  limit(req,res,'login',5)
  const {email,password}=credentials
  if(typeof email!=='string'||!email.trim()||email.length>254||typeof password!=='string'||!password||password.length>256)
    reject('Enter your owner email and password.')
  const result=await supabase(req)('/auth/v1/token?grant_type=password','POST',{email:email.trim(),password})
  const {access_token:token,expires_in:seconds}=await result.json()
  if(!token||!Number.isInteger(seconds)||seconds<=0)reject('No valid session returned.',401)
  const request=supabase(req,token)
  let expires
  try{expires=await assertOwner(request,token)}
  catch(error){
    await request('/auth/v1/logout?scope=local','POST',{}).catch(()=>{})
    throw error
  }
  setCookie(res,local,token,Math.min(seconds,Math.ceil((expires-Date.now())/1000)))
  return {local,expires}
}

export async function authorize(req,res,local,{logout=false,optional=false}={}){
  const prefix=cookieName(local)+'='
  const token=req.headers.cookie?.split(/;\s*/).find(c=>c.startsWith(prefix))?.slice(prefix.length)
  if(!token&&optional)return {session:null}
  if(!token||!/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token))reject('Sign in as owner.',401)
  const request=supabase(req,token)
  if(logout){
    setCookie(res,local)
    await request('/auth/v1/logout?scope=local','POST',{})
    return
  }
  const expires=await assertOwner(request,token)
  return {request,session:{local,expires}}
}
