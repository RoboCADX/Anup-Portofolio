import {randomBytes} from 'node:crypto'
import {createInterface} from 'node:readline/promises'
import {Writable} from 'node:stream'
import {setOwnerPassword} from './cad-owner.mjs'

async function changePassword(){
  if(!process.stdin.isTTY) throw Error('Run CAD-Owner.cmd in a terminal.')
  const muted=new Writable({write(chunk,encoding,done){done()}})
  const input=createInterface({input:process.stdin,output:muted,terminal:true})
  try {
    console.log('Set a new CAD owner password. Your typing will stay hidden.')
    process.stdout.write('New password (9 to 256 characters): ')
    const password=await input.question('')
    process.stdout.write('\nRepeat password: ')
    const repeat=await input.question('')
    console.log()
    if(password!==repeat) throw Error('Passwords did not match. No changes made.')
    await setOwnerPassword(password)
    console.log('Password saved. Use Owner access in the local CAD gallery.')
  } finally {input.close()}
}
try {
  if(process.argv[2]==='--generate'){
    const password=randomBytes(18).toString('base64url')
    await setOwnerPassword(password)
    process.stdout.write(password)
  } else await changePassword()
} catch(error){
  console.error(error.message)
  process.exitCode=1
}
