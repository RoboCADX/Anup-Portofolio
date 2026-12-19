import {randomBytes,scrypt,timingSafeEqual} from 'node:crypto'
import {promisify} from 'node:util'
import {promises as fs} from 'node:fs'
import path from 'node:path'
import {homedir} from 'node:os'

const directory = path.join(process.env.LOCALAPPDATA || homedir(), 'AnupPortfolio')
const verifier = path.join(directory, 'cad-owner.json')
const derive = promisify(scrypt)
const options = {N:65536,r:8,p:2,maxmem:128*1024*1024}
const sessions = new Map()
let attempts = []
let checking = false

export async function setOwnerPassword(password) {
  if(password.length<9 || password.length>256 || !password.trim())
    throw Error('Choose a password of 9 to 256 characters.')
  const salt=randomBytes(24).toString('hex')
  const hash=(await derive(password,salt,32,options)).toString('hex')
  await fs.mkdir(directory,{recursive:true,mode:0o700})
  const temp=verifier+'.'+randomBytes(8).toString('hex')
  await fs.writeFile(temp,JSON.stringify({salt,hash}),{mode:0o600,flag:'wx'})
  await fs.rename(temp,verifier)
}

async function credentials(){
  try {
    const record=JSON.parse(await fs.readFile(verifier,'utf8'))
    if(/^[a-f0-9]{48}$/.test(record.salt) && /^[a-f0-9]{64}$/.test(record.hash)) return record
  } catch { /* Missing verifier means uploads remain locked. */ }
  return null
}

export async function signIn(password){
  attempts=attempts.filter(t=>t>Date.now()-60000)
  if(checking || attempts.length>=5)
    throw Object.assign(new Error('Please wait a minute before trying again.'),{status:429})
  const record=await credentials()
  if(!record) throw Object.assign(new Error('Set a password with CAD-Owner.cmd first.'),{status:403})
  if(!password || password.length>256) return null
  checking=true
  attempts.push(Date.now())
  try {
    const result=await derive(password,record.salt,32,options)
    if(!timingSafeEqual(result,Buffer.from(record.hash,'hex'))) return null
    attempts=[]
    const token=randomBytes(32).toString('base64url')
    const expires=Date.now()+8*3600000
    for(const [id,session] of sessions) if(session.expires<=Date.now()) sessions.delete(id)
    sessions.set(token,{expires,salt:record.salt})
    return {token,expires}
  } finally {checking=false}
}

export async function checkOwner(authorization,lock=false){
  const token=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(authorization||'')?.[1]
  const session=sessions.get(token)
  if(!session) return false
  const valid=session.expires>Date.now() && (await credentials())?.salt===session.salt
  if(lock || !valid) sessions.delete(token)
  return valid
}
